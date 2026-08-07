import {
  DEFAULT_CATEGORIES,
  DEFAULT_MENU_DRAFT,
  DEFAULT_TAGS,
  TAG_COLOR_GROUPS,
} from './constants.js';
import { getAllSnapshot, getValue, replaceAllSnapshot, setValue } from './storage.js';

const KEYS = {
  dishes: 'dishes',
  categories: 'categories',
  tags: 'tags',
  menuDraft: 'menuDraft',
  checklists: 'checklists',
  weeklyPlan: 'weeklyPlan',
};

function createId(prefix) {
  return `${prefix}_${Date.now()}_${Math.floor(Math.random() * 100000)}`;
}

function uniqueTextList(values = []) {
  return Array.from(
    new Set(
      values
        .map((item) => String(item || '').trim())
        .filter(Boolean),
    ),
  );
}

function normalizeCategoryList(categories = []) {
  const defaults = uniqueTextList(DEFAULT_CATEGORIES);
  const incoming = uniqueTextList(categories);
  const extra = incoming.filter((item) => !defaults.includes(item));
  return [...defaults.filter((item) => incoming.includes(item)), ...extra];
}

function getValidTagColor(color) {
  return TAG_COLOR_GROUPS.some((item) => item.key === color) ? color : TAG_COLOR_GROUPS[0].key;
}

function normalizeTag(tag = {}, index = 0) {
  if (typeof tag === 'string') {
    return {
      name: String(tag || '').trim(),
      color: TAG_COLOR_GROUPS[index % TAG_COLOR_GROUPS.length].key,
    };
  }

  return {
    name: String(tag.name || '').trim(),
    color: getValidTagColor(tag.color),
  };
}

function normalizeTagList(tags = []) {
  const result = [];
  const seen = new Set();
  tags.forEach((tag, index) => {
    const normalized = normalizeTag(tag, index);
    if (!normalized.name || seen.has(normalized.name)) {
      return;
    }
    seen.add(normalized.name);
    result.push(normalized);
  });
  return result;
}

function normalizeDish(dish = {}) {
  const timestamp = Date.now();
  const id = dish.id || createId('dish');
  return {
    id,
    name: dish.name || '',
    category: dish.category || DEFAULT_CATEGORIES[0],
    tags: uniqueTextList(dish.tags || []),
    rating: Number(dish.rating) || 0,
    review: dish.review || '',
    note: dish.note || '',
    imageData: dish.imageData || '',
    cost: Number(dish.cost) || 0,
    orderCount: Number(dish.orderCount) || 0,
    createdAt: dish.createdAt || timestamp,
    updatedAt: dish.updatedAt || timestamp,
  };
}

function normalizeDraft(draft = {}) {
  return {
    occasion: draft.occasion || DEFAULT_MENU_DRAFT.occasion,
    dinerCount: Number(draft.dinerCount) || DEFAULT_MENU_DRAFT.dinerCount,
    note: draft.note || '',
    items: Array.isArray(draft.items)
      ? draft.items.map((item) => ({
          dishId: item.dishId,
          quantity: Number(item.quantity) || 1,
        }))
      : [],
    updatedAt: draft.updatedAt || Date.now(),
  };
}

function normalizeChecklist(checklist = {}) {
  return {
    id: checklist.id || createId('checklist'),
    occasion: checklist.occasion || '未命名菜单',
    dinerCount: Number(checklist.dinerCount) || 0,
    note: checklist.note || '',
    suggestion: checklist.suggestion || '',
    totalDishTypes: Number(checklist.totalDishTypes) || 0,
    totalServings: Number(checklist.totalServings) || 0,
    averageRating: checklist.averageRating || '0.0',
    totalCost: Number(checklist.totalCost) || 0,
    categories: Array.isArray(checklist.categories) ? checklist.categories : [],
    items: Array.isArray(checklist.items) ? checklist.items : [],
    generatedAt: checklist.generatedAt || Date.now(),
    updatedAt: checklist.updatedAt || checklist.generatedAt || Date.now(),
  };
}

export async function bootstrapLocalData() {
  const [dishes, categories, tags, menuDraft, checklists] = await Promise.all([
    getValue(KEYS.dishes, null),
    getValue(KEYS.categories, null),
    getValue(KEYS.tags, null),
    getValue(KEYS.menuDraft, null),
    getValue(KEYS.checklists, null),
  ]);

  if (!categories) {
    await setValue(KEYS.categories, normalizeCategoryList(DEFAULT_CATEGORIES));
  }

  if (!tags) {
    await setValue(KEYS.tags, normalizeTagList(DEFAULT_TAGS));
  }

  if (!menuDraft) {
    await setValue(KEYS.menuDraft, normalizeDraft(DEFAULT_MENU_DRAFT));
  }

  if (!checklists) {
    await setValue(KEYS.checklists, []);
  }

  if (!(await getValue(KEYS.weeklyPlan, null))) {
    await setValue(KEYS.weeklyPlan, {});
  }

  if (!dishes) {
    const now = Date.now();
    await setValue(KEYS.dishes, [
      normalizeDish({
        id: createId('dish'),
        name: '可乐鸡翅',
        category: '家常菜',
        tags: ['招牌菜', '聚会必备', '下饭'],
        rating: 5,
        review: '甜咸平衡很稳，聚会时最容易被先抢光。',
        note: '鸡翅提前划刀更入味，建议配米饭。',
        cost: 28,
        orderCount: 6,
        createdAt: now,
        updatedAt: now,
      }),
      normalizeDish({
        id: createId('dish'),
        name: '凉拌黄瓜',
        category: '凉菜',
        tags: ['清爽', '快手菜'],
        rating: 4,
        review: '清爽解腻，适合搭配重口味主菜。',
        note: '蒜末和香醋可以稍微多一点。',
        cost: 10,
        orderCount: 3,
        createdAt: now,
        updatedAt: now,
      }),
      normalizeDish({
        id: createId('dish'),
        name: '番茄肥牛汤',
        category: '汤羹',
        tags: ['聚会必备', '高颜值'],
        rating: 5,
        review: '很适合天气凉一点的时候，出锅快。',
        note: '最后加金针菇会更丰富。',
        cost: 36,
        orderCount: 5,
        createdAt: now,
        updatedAt: now,
      }),
    ]);
  }
}

export async function getCategories() {
  return normalizeCategoryList(await getValue(KEYS.categories, DEFAULT_CATEGORIES));
}

export async function saveCategories(categories) {
  const value = normalizeCategoryList(categories);
  await setValue(KEYS.categories, value);
  return value;
}

export async function addCategory(name) {
  return saveCategories([...(await getCategories()), name]);
}

export async function renameCategory(oldName, newName) {
  const nextCategories = (await getCategories()).map((item) => (item === oldName ? newName : item));
  const categories = await saveCategories(nextCategories);
  const dishes = await getDishes();
  await setValue(
    KEYS.dishes,
    dishes.map((dish) =>
      normalizeDish({
        ...dish,
        category: dish.category === oldName ? newName : dish.category,
      }),
    ),
  );
  return categories;
}

export async function deleteCategory(categoryName) {
  const currentCategories = await getCategories();
  const nextCategories = currentCategories.filter((item) => item !== categoryName);
  const fallbackCategory = nextCategories[0] || '未分类';
  const categories = await saveCategories(nextCategories.length ? nextCategories : [fallbackCategory]);
  const dishes = await getDishes();
  await setValue(
    KEYS.dishes,
    dishes.map((dish) =>
      normalizeDish({
        ...dish,
        category: dish.category === categoryName ? fallbackCategory : dish.category,
      }),
    ),
  );
  return categories;
}

export async function getTags() {
  return normalizeTagList(await getValue(KEYS.tags, DEFAULT_TAGS));
}

export async function saveTags(tags) {
  const value = normalizeTagList(tags);
  await setValue(KEYS.tags, value);
  return value;
}

export async function addTag(tag) {
  return saveTags([...(await getTags()), tag]);
}

export async function deleteTag(tagName) {
  const nextTags = (await getTags()).filter((tag) => tag.name !== tagName);
  await saveTags(nextTags);
  const dishes = await getDishes();
  await setValue(
    KEYS.dishes,
    dishes.map((dish) =>
      normalizeDish({
        ...dish,
        tags: dish.tags.filter((tag) => tag !== tagName),
      }),
    ),
  );
  return nextTags;
}

export async function getDishes() {
  const dishes = (await getValue(KEYS.dishes, [])).map(normalizeDish);
  return dishes.sort((left, right) => {
    if (right.orderCount !== left.orderCount) {
      return right.orderCount - left.orderCount;
    }
    return right.updatedAt - left.updatedAt;
  });
}

export async function getDishById(id) {
  return (await getDishes()).find((dish) => dish.id === id) || null;
}

export async function saveDish(payload) {
  const dishes = await getDishes();
  const index = dishes.findIndex((dish) => dish.id === payload.id);
  const currentDish = index >= 0 ? dishes[index] : null;
  const timestamp = Date.now();
  const dish = normalizeDish({
    ...currentDish,
    ...payload,
    id: payload.id || (currentDish && currentDish.id) || createId('dish'),
    createdAt: payload.createdAt || (currentDish && currentDish.createdAt) || timestamp,
    updatedAt: timestamp,
  });

  if (index >= 0) {
    dishes[index] = dish;
  } else {
    dishes.unshift(dish);
  }

  await setValue(KEYS.dishes, dishes);

  if (dish.category) {
    await addCategory(dish.category);
  }

  if (dish.tags.length) {
    const existingTags = await getTags();
    const names = existingTags.map((item) => item.name);
    const missing = dish.tags
      .filter((tag) => !names.includes(tag))
      .map((tag, index) => ({
        name: tag,
        color: TAG_COLOR_GROUPS[index % TAG_COLOR_GROUPS.length].key,
      }));
    if (missing.length) {
      await saveTags([...existingTags, ...missing]);
    }
  }

  return dish;
}

export async function deleteDish(id) {
  const dishes = (await getDishes()).filter((dish) => dish.id !== id);
  await setValue(KEYS.dishes, dishes);

  const draft = await getMenuDraft();
  draft.items = draft.items.filter((item) => item.dishId !== id);
  draft.updatedAt = Date.now();
  await setValue(KEYS.menuDraft, draft);
}

export async function getMenuDraft() {
  return normalizeDraft(await getValue(KEYS.menuDraft, DEFAULT_MENU_DRAFT));
}

export async function saveMenuDraft(draft) {
  const nextDraft = normalizeDraft({
    ...(await getMenuDraft()),
    ...draft,
    updatedAt: Date.now(),
  });
  await setValue(KEYS.menuDraft, nextDraft);
  return nextDraft;
}

export async function addDishToMenu(dishId) {
  const draft = await getMenuDraft();
  const existing = draft.items.find((item) => item.dishId === dishId);
  if (existing) {
    existing.quantity += 1;
  } else {
    draft.items.push({ dishId, quantity: 1 });
  }
  draft.updatedAt = Date.now();
  await setValue(KEYS.menuDraft, draft);
  return draft;
}

export async function updateMenuItemQuantity(dishId, quantity) {
  const draft = await getMenuDraft();
  draft.items = draft.items
    .map((item) => (item.dishId === dishId ? { ...item, quantity } : item))
    .filter((item) => item.quantity > 0);
  draft.updatedAt = Date.now();
  await setValue(KEYS.menuDraft, draft);
  return draft;
}

export async function clearMenuDraft() {
  const draft = await getMenuDraft();
  await setValue(
    KEYS.menuDraft,
    normalizeDraft({
      ...draft,
      occasion: draft.occasion || '日常吃饭',
      dinerCount: draft.dinerCount || 2,
      items: [],
      updatedAt: Date.now(),
    }),
  );
}

export async function getWeeklyPlan() {
  return (await getValue(KEYS.weeklyPlan, {})) || {};
}

export async function addDishToWeek(dateKey, dishId) {
  const plan = await getWeeklyPlan();
  const day = plan[dateKey] || { items: [] };
  const existing = day.items.find((item) => item.dishId === dishId);
  if (existing) {
    existing.quantity += 1;
  } else {
    day.items.push({ dishId, quantity: 1 });
  }
  plan[dateKey] = day;
  await setValue(KEYS.weeklyPlan, plan);
  return day;
}

export async function updateWeekItemQuantity(dateKey, dishId, quantity) {
  const plan = await getWeeklyPlan();
  const day = plan[dateKey];
  if (!day) {
    return null;
  }
  day.items = day.items
    .map((item) => (item.dishId === dishId ? { ...item, quantity } : item))
    .filter((item) => item.quantity > 0);
  if (day.items.length) {
    plan[dateKey] = day;
  } else {
    delete plan[dateKey];
  }
  await setValue(KEYS.weeklyPlan, plan);
  return day;
}

export async function removeDishFromWeek(dateKey, dishId) {
  const plan = await getWeeklyPlan();
  const day = plan[dateKey];
  if (!day) {
    return;
  }
  day.items = day.items.filter((item) => item.dishId !== dishId);
  if (day.items.length) {
    plan[dateKey] = day;
  } else {
    delete plan[dateKey];
  }
  await setValue(KEYS.weeklyPlan, plan);
}

export async function clearWeekDay(dateKey) {
  const plan = await getWeeklyPlan();
  delete plan[dateKey];
  await setValue(KEYS.weeklyPlan, plan);
}

export async function getChecklists() {
  const checklists = (await getValue(KEYS.checklists, [])).map(normalizeChecklist);
  return checklists.sort((left, right) => right.generatedAt - left.generatedAt);
}

export async function getChecklistById(id) {
  return (await getChecklists()).find((item) => item.id === id) || null;
}

export async function saveChecklist(checklist) {
  const checklists = await getChecklists();
  const index = checklists.findIndex((item) => item.id === checklist.id);
  const nextChecklist = normalizeChecklist({
    ...checklist,
    updatedAt: Date.now(),
  });
  if (index >= 0) {
    checklists[index] = nextChecklist;
  } else {
    checklists.unshift(nextChecklist);
  }
  await setValue(KEYS.checklists, checklists);
  return nextChecklist;
}

export async function updateChecklistItemQuantity(checklistId, dishId, quantity) {
  const checklist = await getChecklistById(checklistId);
  if (!checklist) {
    return null;
  }

  checklist.items = checklist.items
    .map((item) => {
      if (item.dishId !== dishId) {
        return item;
      }
      const nextQuantity = Math.max(0, quantity);
      return {
        ...item,
        quantity: nextQuantity,
        totalCost: Number(item.cost || 0) * nextQuantity,
      };
    })
    .filter((item) => item.quantity > 0);

  checklist.totalDishTypes = checklist.items.length;
  checklist.totalServings = checklist.items.reduce((sum, item) => sum + item.quantity, 0);
  checklist.totalCost = checklist.items.reduce((sum, item) => sum + Number(item.totalCost || 0), 0);
  checklist.averageRating = checklist.items.length
    ? (
        checklist.items.reduce((sum, item) => sum + Number(item.rating || 0), 0) /
        checklist.items.length
      ).toFixed(1)
    : '0.0';
  checklist.categories = Array.from(
    checklist.items.reduce((map, item) => {
      map.set(item.category, (map.get(item.category) || 0) + item.quantity);
      return map;
    }, new Map()),
    ([name, count]) => ({ name, count }),
  );
  checklist.suggestion = checklist.totalDishTypes >= 4
    ? '这份菜单已经很完整了，可以直接照着准备。'
    : '还可以再补一道凉菜或汤，让搭配更完整。';

  return saveChecklist(checklist);
}

export async function exportBackup() {
  return {
    version: 1,
    exportedAt: Date.now(),
    data: await getAllSnapshot(),
  };
}

export async function importBackup(backup) {
  if (!backup || typeof backup !== 'object' || !backup.data) {
    throw new Error('备份文件格式不正确');
  }
  await replaceAllSnapshot(backup.data);
}

function clampRating(value) {
  const number = Number(value) || 0;
  return Math.min(5, Math.max(1, Math.round(number)));
}

// 按菜名（忽略大小写与首尾空格）合并两人各自的菜品。
// 同名菜品：保留本机记录为基础，累加点单次数、合并标签，其余字段取较完整的一方。
// 返回合并后的菜品列表，以及用于预览的「新增」与「合并」明细。
function mergeDishes(localDishes = [], incomingDishes = []) {
  const map = new Map();
  const addedList = [];
  const mergedList = [];
  const keyOf = (dish) => String(dish.name || '').trim().toLowerCase();

  localDishes.forEach((dish) => {
    const key = keyOf(dish);
    if (key) {
      map.set(key, { ...dish });
    }
  });

  incomingDishes.forEach((dish) => {
    const key = keyOf(dish);
    if (!key) {
      return;
    }
    const existing = map.get(key);
    if (existing) {
      const oldOrderCount = Number(existing.orderCount) || 0;
      const incomingOrderCount = Number(dish.orderCount) || 0;
      const existingTags = existing.tags || [];
      const incomingTags = dish.tags || [];
      const addedTags = incomingTags.filter((tag) => !existingTags.includes(tag));
      const fromRating = Number(existing.rating) || 0;
      const toRating = clampRating((fromRating + (Number(dish.rating) || 0)) / 2);

      map.set(key, {
        ...existing,
        orderCount: oldOrderCount + incomingOrderCount,
        tags: Array.from(new Set([...existingTags, ...incomingTags])),
        rating: toRating,
        review: existing.review || dish.review || '',
        note: existing.note || dish.note || '',
        cost: Number(existing.cost) > 0 ? existing.cost : Number(dish.cost) || 0,
        category: existing.category || dish.category || '',
        imageData: existing.imageData || dish.imageData || '',
        createdAt: Math.min(Number(existing.createdAt) || Date.now(), Number(dish.createdAt) || Date.now()),
        updatedAt: Math.max(Number(existing.updatedAt) || 0, Number(dish.updatedAt) || 0),
      });

      mergedList.push({
        name: dish.name,
        fromOrderCount: oldOrderCount,
        toOrderCount: oldOrderCount + incomingOrderCount,
        addedTags,
        fromRating,
        toRating,
        hadImage: !!existing.imageData,
        willHaveImage: !!(existing.imageData || dish.imageData),
      });
    } else {
      map.set(key, { ...dish });
      addedList.push({
        name: dish.name,
        category: dish.category,
        willHaveImage: !!dish.imageData,
      });
    }
  });

  return {
    dishes: Array.from(map.values()).map(normalizeDish),
    addedDishes: addedList.length,
    updatedDishes: mergedList.length,
    addedList,
    mergedList,
  };
}

// 用「聚餐主题 + 菜品明细（dishId|数量）」生成历史清单指纹，用于跨设备去重。
// 主题和菜品完全一致的历史清单视为同一份，重复导入时会被跳过而不重复累加。
function checklistSignature(checklist = {}) {
  const items = (checklist.items || [])
    .map((item) => `${item.dishId}|${Number(item.quantity) || 0}`)
    .sort()
    .join(';');
  return `${String(checklist.occasion || '').trim()}::${items}`;
}

// 计算合并后的数据快照与明细，不写入存储（纯函数，便于预览）。
// 历史清单按指纹去重：主题与菜品明细都相同的记录视为同一份，不会重复导入。
export function computeMergedData(localData = {}, incomingData = {}) {
  const localDishes = (localData.dishes || []).map(normalizeDish);
  const incomingDishes = (incomingData.dishes || []).map(normalizeDish);
  const { dishes, addedDishes, updatedDishes, addedList, mergedList } = mergeDishes(
    localDishes,
    incomingDishes,
  );

  const localCategories = normalizeCategoryList(localData.categories || []);
  const categories = normalizeCategoryList([...localCategories, ...(incomingData.categories || [])]);
  const addedCategoriesList = categories.filter((item) => !localCategories.includes(item));

  const localTagNames = new Set(
    (localData.tags || []).map((tag) => (typeof tag === 'string' ? tag : tag?.name || '')),
  );
  const tags = normalizeTagList([...(localData.tags || []), ...(incomingData.tags || [])]);
  const addedTagsList = tags.filter((tag) => !localTagNames.has(tag.name));

  const localChecklists = (localData.checklists || []).map(normalizeChecklist);
  const incomingChecklists = (incomingData.checklists || []).map(normalizeChecklist);
  const seenSignatures = new Set(localChecklists.map(checklistSignature));
  const checklists = [...localChecklists];
  const addedChecklistsList = [];
  let addedChecklists = 0;
  let duplicateChecklists = 0;
  incomingChecklists.forEach((item) => {
    const signature = checklistSignature(item);
    if (seenSignatures.has(signature)) {
      duplicateChecklists += 1;
    } else {
      checklists.push(item);
      seenSignatures.add(signature);
      addedChecklists += 1;
      addedChecklistsList.push({
        occasion: item.occasion,
        generatedAt: item.generatedAt,
        dinerCount: item.dinerCount,
        totalCost: Number(item.totalCost || 0),
      });
    }
  });

  const merged = {
    ...localData,
    dishes,
    categories,
    tags,
    checklists,
    menuDraft: localData.menuDraft ?? incomingData.menuDraft,
  };

  return {
    data: merged,
    summary: {
      addedDishes,
      updatedDishes,
      addedCategories: addedCategoriesList.length,
      addedTags: addedTagsList.length,
      addedChecklists,
      duplicateChecklists,
    },
    details: {
      addedDishes: addedList,
      mergedDishes: mergedList,
      addedCategories: addedCategoriesList,
      addedTags: addedTagsList.map((tag) => tag.name),
      addedChecklists: addedChecklistsList,
      duplicateChecklists,
    },
  };
}

// 读取本机数据并与对方的备份合并后写回。返回合并摘要。
export async function mergeImportBackup(backup) {
  if (!backup || typeof backup !== 'object' || !backup.data) {
    throw new Error('备份文件格式不正确');
  }
  const localSnapshot = await getAllSnapshot();
  const { data: merged, summary } = computeMergedData(localSnapshot, backup.data);
  await replaceAllSnapshot(merged);
  return summary;
}

export async function generateChecklistFromDraft() {
  const draft = await getMenuDraft();
  return buildChecklistFromItems(draft.items, {
    occasion: draft.occasion || '未命名菜单',
    dinerCount: Number(draft.dinerCount || 0),
    note: draft.note || '',
  });
}

const WEEKDAY_LABELS = ['一', '二', '三', '四', '五', '六', '日'];

export async function generateChecklistFromWeek(dateKey) {
  const plan = await getWeeklyPlan();
  let items = [];
  let occasion = '本周菜单';

  if (dateKey && dateKey !== 'all') {
    items = (plan[dateKey]?.items || []).map((item) => ({ ...item }));
    const date = new Date(`${dateKey}T00:00:00`);
    const weekday = WEEKDAY_LABELS[(date.getDay() + 6) % 7];
    occasion = `周${weekday}菜单`;
  } else {
    Object.values(plan).forEach((day) => {
      (day.items || []).forEach((item) => {
        const existing = items.find((entry) => entry.dishId === item.dishId);
        if (existing) {
          existing.quantity += item.quantity;
        } else {
          items.push({ ...item });
        }
      });
    });
    occasion = '本周菜单';
  }

  return buildChecklistFromItems(items, { occasion, dinerCount: 2 });
}

async function buildChecklistFromItems(items = [], meta = {}) {
  const dishes = await getDishes();
  const selectedDishes = items
    .map((item) => {
      const dish = dishes.find((entry) => entry.id === item.dishId);
      if (!dish) {
        return null;
      }
      const quantity = Number(item.quantity) || 1;
      const totalCost = Number(dish.cost || 0) * quantity;
      return {
        dishId: dish.id,
        name: dish.name,
        category: dish.category,
        quantity,
        note: dish.note || '',
        rating: dish.rating,
        cost: Number(dish.cost || 0),
        totalCost,
        imageData: dish.imageData || '',
      };
    })
    .filter(Boolean);

  if (!selectedDishes.length) {
    return null;
  }

  const categoryMap = selectedDishes.reduce((map, item) => {
    map.set(item.category, (map.get(item.category) || 0) + item.quantity);
    return map;
  }, new Map());

  const checklist = await saveChecklist({
    id: createId('checklist'),
    occasion: meta.occasion || '未命名菜单',
    dinerCount: Number(meta.dinerCount || 0),
    note: meta.note || '',
    suggestion: selectedDishes.length >= 4 ? '菜单已经比较完整了。' : '建议再补一道菜让搭配更平衡。',
    totalDishTypes: selectedDishes.length,
    totalServings: selectedDishes.reduce((sum, item) => sum + item.quantity, 0),
    averageRating: (
      selectedDishes.reduce((sum, item) => sum + item.rating, 0) / selectedDishes.length
    ).toFixed(1),
    totalCost: selectedDishes.reduce((sum, item) => sum + item.totalCost, 0),
    categories: Array.from(categoryMap, ([name, count]) => ({ name, count })),
    items: selectedDishes,
    generatedAt: Date.now(),
  });

  await setValue(
    KEYS.dishes,
    dishes.map((dish) => {
      const matched = selectedDishes.find((item) => item.dishId === dish.id);
      return matched
        ? normalizeDish({
            ...dish,
            orderCount: dish.orderCount + matched.quantity,
          })
        : dish;
    }),
  );

  return checklist;
}
