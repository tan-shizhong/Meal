import './styles.css';
import { TAG_COLOR_GROUPS } from './constants.js';
import {
  addCategory,
  addDishToMenu,
  addTag,
  bootstrapLocalData,
  clearMenuDraft,
  clearWeekDay,
  deleteCategory,
  deleteDish,
  deleteTag,
  exportBackup,
  generateChecklistFromDraft,
  generateChecklistFromWeek,
  getCategories,
  getChecklistById,
  getChecklists,
  getDishes,
  getMenuDraft,
  getTags,
  getWeeklyPlan,
  importBackup,
  mergeImportBackup,
  computeMergedData,
  removeDishFromWeek,
  renameCategory,
  saveDish,
  saveMenuDraft,
  updateChecklistItemQuantity,
  updateMenuItemQuantity,
  updateWeekItemQuantity,
  addDishToWeek,
} from './repository.js';
import { downloadJson, escapeHtml, formatDateKey, formatDateTime, readFileAsDataUrl, readFileAsText } from './utils.js';
import { getAllSnapshot } from './storage.js';

const app = document.querySelector('#app');

const state = {
  activeTab: 'library',
  activeCategory: '全部',
  keyword: '',
  dishes: [],
  categories: [],
  tags: [],
  menuDraft: null,
  checklists: [],
  selectedChecklistId: null,
  weeklyPlan: {},
  weekOffset: 0,
  weekPickerDay: null,
  weekFilterCategory: '全部',
  weekKeyword: '',
  editingDishId: null,
  dishDraft: null,
  mergePreview: null,
  categoryInput: '',
  categoryEditTarget: '',
  newTagName: '',
  newTagColor: TAG_COLOR_GROUPS[0].key,
  busy: false,
};

function setBusy(value) {
  state.busy = value;
  render();
}

function buildMenuSummary() {
  const selectedDishes = (state.menuDraft?.items || [])
    .map((item) => {
      const dish = state.dishes.find((entry) => entry.id === item.dishId);
      if (!dish) {
        return null;
      }
      const totalCost = Number(dish.cost || 0) * item.quantity;
      return {
        ...dish,
        quantity: item.quantity,
        totalCost,
      };
    })
    .filter(Boolean);

  const totalCost = selectedDishes.reduce((sum, item) => sum + item.totalCost, 0);
  return {
    selectedDishes,
    totalDishTypes: selectedDishes.length,
    totalServings: selectedDishes.reduce((sum, item) => sum + item.quantity, 0),
    averageRating: selectedDishes.length
      ? (
          selectedDishes.reduce((sum, item) => sum + item.rating, 0) / selectedDishes.length
        ).toFixed(1)
      : '0.0',
    totalCost,
  };
}

async function refreshData() {
  state.categories = await getCategories();
  state.tags = await getTags();
  state.dishes = await getDishes();
  state.menuDraft = await getMenuDraft();
  state.checklists = await getChecklists();
  state.weeklyPlan = await getWeeklyPlan();
  if (state.selectedChecklistId) {
    const checklist = await getChecklistById(state.selectedChecklistId);
    if (!checklist) {
      state.selectedChecklistId = null;
    }
  }
}

function ensureDishDraft() {
  if (!state.dishDraft) {
    state.dishDraft = {
      id: '',
      name: '',
      category: state.categories[0] || '家常菜',
      tags: [],
      rating: 4,
      review: '',
      note: '',
      imageData: '',
      cost: '',
    };
  }
}

function renderHeader() {
  return `
    <header class="app-header">
      <div>
        <div class="app-kicker">本地离线版</div>
        <h1>饭搭子菜单</h1>
        <p>所有数据只保存在本机，可导出备份迁移到新手机。</p>
      </div>
      <div class="header-actions">
        <button data-action="open-export">导出备份</button>
        <button data-action="open-import">导入备份</button>
        <button data-action="open-merge">合并导入</button>
      </div>
    </header>
  `;
}

function renderTabs() {
  const tabs = [
    ['library', '菜品库'],
    ['menu', '本次菜单'],
    ['weekly', '周菜单'],
    ['checklists', '历史清单'],
    ['stats', '统计'],
  ];

  return `
    <nav class="tabs">
      ${tabs
        .map(
          ([key, label]) => `
            <button class="tab ${state.activeTab === key ? 'tab--active' : ''}" data-tab="${key}">
              ${label}
            </button>
          `,
        )
        .join('')}
    </nav>
  `;
}

function renderLibrary() {
  const filtered = state.dishes.filter((dish) => {
    const matchesCategory = state.activeCategory === '全部' || dish.category === state.activeCategory;
    const keyword = state.keyword.trim().toLowerCase();
    const matchesKeyword =
      !keyword ||
      [dish.name, dish.review, dish.note, dish.category, ...(dish.tags || [])]
        .join(' ')
        .toLowerCase()
        .includes(keyword);
    return matchesCategory && matchesKeyword;
  });

  const topDishes = state.dishes.slice(0, 3);

  return `
    <section class="hero">
      <div>
        <div class="hero-kicker">做饭决策区</div>
        <h2>按分类找菜，按图片回忆，按价格和热度决定今晚做什么。</h2>
      </div>
      <button class="primary-btn" data-action="open-dish-form">新增菜品</button>
    </section>

    <section class="top-board">
      ${topDishes
        .map(
          (dish, index) => `
            <article class="top-card">
              <div class="top-rank">TOP ${index + 1}</div>
              <div class="top-name">${escapeHtml(dish.name)}</div>
              <div class="top-meta">${escapeHtml(dish.category)} · 已点 ${dish.orderCount} 次 · ¥${Number(dish.cost || 0).toFixed(2)}</div>
            </article>
          `,
        )
        .join('')}
    </section>

    <section class="library-layout">
      <aside class="sidebar">
        <div class="sidebar-title">分类</div>
        <input class="search-input" data-field="keyword" placeholder="搜索菜名、标签、备注" value="${escapeHtml(state.keyword)}" />
        <div class="category-list">
          ${['全部', ...state.categories]
            .map(
              (category) => `
                <button class="category-chip ${state.activeCategory === category ? 'category-chip--active' : ''}" data-action="switch-category" data-category="${escapeHtml(category)}">
                  ${escapeHtml(category)}
                </button>
              `,
            )
            .join('')}
        </div>
      </aside>

      <div class="card-grid">
        ${filtered.length
          ? filtered
              .map(
                (dish) => `
                  <article class="dish-card">
                    <div class="dish-image-wrap">
                      ${
                        dish.imageData
                          ? `<img class="dish-image" src="${dish.imageData}" alt="${escapeHtml(dish.name)}" data-action="preview-image" data-image="${dish.imageData}" />`
                          : `<div class="dish-image dish-image--empty">${escapeHtml(dish.name.slice(0, 2))}</div>`
                      }
                      <div class="dish-badge">已点 ${dish.orderCount} 次</div>
                    </div>
                    <div class="dish-content">
                      <div class="dish-title-row">
                        <h3>${escapeHtml(dish.name)}</h3>
                        <div class="dish-price">¥${Number(dish.cost || 0).toFixed(2)}</div>
                      </div>
                      <div class="dish-meta">${escapeHtml(dish.category)} · 推荐度 ${dish.rating}/5</div>
                      <div class="dish-tags">
                        ${dish.tags
                          .map((tag) => {
                            const found = state.tags.find((item) => item.name === tag);
                            return `<span class="tag tag--${found?.color || 'sunset'}">${escapeHtml(tag)}</span>`;
                          })
                          .join('')}
                      </div>
                      <p class="dish-text">${escapeHtml(dish.review || '还没有写下这道菜的心得。')}</p>
                      <div class="dish-actions">
                        <button data-action="edit-dish" data-id="${dish.id}">编辑</button>
                        <button data-action="delete-dish" data-id="${dish.id}" data-name="${escapeHtml(dish.name)}">删除</button>
                        <button class="primary-btn" data-action="add-to-menu" data-id="${dish.id}">加入菜单</button>
                      </div>
                    </div>
                  </article>
                `,
              )
              .join('')
          : '<div class="empty-card">这个分类下还没有菜。</div>'}
      </div>
    </section>
  `;
}

function renderMenu() {
  const summary = buildMenuSummary();
  return `
    <section class="panel">
      <div class="section-header">
        <div>
          <h2>本次菜单</h2>
          <p>本地版不再支持多人实时协作，但会保留完整清单历史。</p>
        </div>
      </div>

      <div class="form-grid">
        <label class="form-field">
          <span>聚餐主题</span>
          <input data-menu-field="occasion" value="${escapeHtml(state.menuDraft?.occasion || '日常吃饭')}" />
        </label>
        <label class="form-field">
          <span>用餐人数</span>
          <input type="number" min="1" data-menu-field="dinerCount" value="${Number(state.menuDraft?.dinerCount || 2)}" />
        </label>
      </div>

      <label class="form-field">
        <span>菜单备注</span>
        <textarea data-menu-field="note">${escapeHtml(state.menuDraft?.note || '')}</textarea>
      </label>

      <div class="stats-grid">
        <article class="stat-card"><strong>${summary.totalDishTypes}</strong><span>已选菜品</span></article>
        <article class="stat-card"><strong>${summary.totalServings}</strong><span>计划份数</span></article>
        <article class="stat-card"><strong>${summary.averageRating}</strong><span>平均推荐度</span></article>
        <article class="stat-card"><strong>¥${summary.totalCost.toFixed(2)}</strong><span>这顿饭总金额</span></article>
      </div>
    </section>

    <section class="list-section">
      ${
        summary.selectedDishes.length
          ? summary.selectedDishes
              .map(
                (dish) => `
                  <article class="menu-row">
                    <div>
                      <h3>${escapeHtml(dish.name)}</h3>
                      <div class="dish-meta">${escapeHtml(dish.category)} · 推荐度 ${dish.rating}/5 · 已点 ${dish.orderCount} 次</div>
                      <div class="price-line">单份 ¥${Number(dish.cost || 0).toFixed(2)} · 小计 ¥${dish.totalCost.toFixed(2)}</div>
                    </div>
                    <div class="qty-box">
                      <button data-action="menu-qty-down" data-id="${dish.id}" data-qty="${dish.quantity}">-</button>
                      <span>${dish.quantity}</span>
                      <button data-action="menu-qty-up" data-id="${dish.id}" data-qty="${dish.quantity}">+</button>
                    </div>
                  </article>
                `,
              )
              .join('')
          : '<div class="empty-card">还没有加入任何菜。</div>'
      }
    </section>

    <div class="footer-bar">
      <button class="primary-btn" data-action="generate-checklist">生成清单</button>
      <button data-action="clear-menu">清空菜单</button>
    </div>
  `;
}

function renderChecklists() {
  const selected = state.selectedChecklistId
    ? state.checklists.find((item) => item.id === state.selectedChecklistId)
    : null;

  return `
    <section class="checklists-layout">
      <div class="checklist-list">
        ${state.checklists.length
          ? state.checklists
              .map(
                (item) => `
                  <article class="checklist-card ${state.selectedChecklistId === item.id ? 'checklist-card--active' : ''}" data-action="open-checklist" data-id="${item.id}">
                    <h3>${escapeHtml(item.occasion)}</h3>
                    <div class="dish-meta">${formatDateTime(item.generatedAt)}</div>
                    <div class="dish-meta">${item.dinerCount} 人 · ${item.totalDishTypes} 道菜 · ¥${Number(item.totalCost || 0).toFixed(2)}</div>
                  </article>
                `,
              )
              .join('')
          : '<div class="empty-card">还没有生成过清单。</div>'}
      </div>
      <div class="checklist-detail">
        ${
          selected
            ? renderChecklistDetail(selected)
            : '<div class="empty-card">选择左侧一份清单查看详情。</div>'
        }
      </div>
    </section>
  `;
}

function renderChecklistDetail(checklist) {
  return `
    <section class="panel">
      <div class="section-header">
        <div>
          <h2>${escapeHtml(checklist.occasion)}</h2>
          <p>${formatDateTime(checklist.generatedAt)}</p>
        </div>
        <button class="primary-btn" data-action="copy-checklist" data-id="${checklist.id}">复制清单</button>
      </div>

      <div class="stats-grid">
        <article class="stat-card"><strong>${checklist.dinerCount}</strong><span>用餐人数</span></article>
        <article class="stat-card"><strong>${checklist.totalDishTypes}</strong><span>菜品数量</span></article>
        <article class="stat-card"><strong>${checklist.totalServings}</strong><span>总份数</span></article>
        <article class="stat-card"><strong>¥${Number(checklist.totalCost || 0).toFixed(2)}</strong><span>总金额</span></article>
      </div>

      <div class="note-box">菜单备注：${escapeHtml(checklist.note || '暂无备注')}</div>

      <div class="list-section">
        ${checklist.items
          .map(
            (item) => `
              <article class="menu-row">
                <div class="menu-row__main">
                  ${
                    item.imageData
                      ? `<img class="thumb" src="${item.imageData}" alt="${escapeHtml(item.name)}" data-action="preview-image" data-image="${item.imageData}" />`
                      : `<div class="thumb thumb--empty">${escapeHtml(item.name.slice(0, 2))}</div>`
                  }
                  <div>
                    <h3>${escapeHtml(item.name)}</h3>
                    <div class="dish-meta">${escapeHtml(item.category)} · 推荐度 ${item.rating}/5</div>
                    <div class="price-line">单份 ¥${Number(item.cost || 0).toFixed(2)} · 小计 ¥${Number(item.totalCost || 0).toFixed(2)}</div>
                  </div>
                </div>
                <div class="qty-box">
                  <button data-action="checklist-qty-down" data-id="${item.dishId}" data-checklist="${checklist.id}" data-qty="${item.quantity}">-</button>
                  <span>${item.quantity}</span>
                  <button data-action="checklist-qty-up" data-id="${item.dishId}" data-checklist="${checklist.id}" data-qty="${item.quantity}">+</button>
                </div>
              </article>
            `,
          )
          .join('')}
      </div>
    </section>
  `;
}

const WEEKDAY_LABELS = ['一', '二', '三', '四', '五', '六', '日'];

function getWeekDays(offset) {
  const now = new Date();
  const base = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const day = base.getDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;
  base.setDate(base.getDate() + diffToMonday + offset * 7);
  const days = [];
  for (let index = 0; index < 7; index += 1) {
    days.push(new Date(base.getFullYear(), base.getMonth(), base.getDate() + index));
  }
  return days;
}

function resolveWeekItems(items = []) {
  return items
    .map((item) => {
      const dish = state.dishes.find((entry) => entry.id === item.dishId);
      if (!dish) {
        return null;
      }
      const quantity = Number(item.quantity) || 1;
      const totalCost = Number(dish.cost || 0) * quantity;
      return { ...dish, quantity, totalCost };
    })
    .filter(Boolean);
}

function renderWeekly() {
  const days = getWeekDays(state.weekOffset);
  const todayKey = formatDateKey(new Date());
  const plan = state.weeklyPlan || {};

  const weekItems = [];
  Object.values(plan).forEach((day) => {
    (day.items || []).forEach((item) => weekItems.push(item));
  });
  const weekResolved = resolveWeekItems(weekItems);
  const weekServings = weekResolved.reduce((sum, item) => sum + item.quantity, 0);
  const weekCost = weekResolved.reduce((sum, item) => sum + item.totalCost, 0);

  return `
    <section class="panel">
      <div class="section-header">
        <div>
          <h2>周菜单规划</h2>
          <p>把想做的菜安排到具体某一天，提前规划一周吃什么。</p>
        </div>
      </div>

      <div class="week-nav">
        <button data-action="week-prev">‹ 上一周</button>
        <button class="primary-btn" data-action="week-today">回到本周</button>
        <button data-action="week-next">下一周 ›</button>
        <button data-action="week-generate-all">生成本周清单</button>
      </div>

      <div class="stats-grid week-summary">
        <article class="stat-card"><strong>${weekResolved.length}</strong><span>本周计划菜品</span></article>
        <article class="stat-card"><strong>${weekServings}</strong><span>本周计划份数</span></article>
        <article class="stat-card"><strong>¥${weekCost.toFixed(2)}</strong><span>本周预估花费</span></article>
      </div>
    </section>

    <section class="week-board">
      ${days.map((date) => renderWeekDay(date, todayKey, plan)).join('')}
    </section>
  `;
}

function renderWeekDay(date, todayKey, plan) {
  const key = formatDateKey(date);
  const label = WEEKDAY_LABELS[(date.getDay() + 6) % 7];
  const isToday = key === todayKey;
  const day = plan[key];
  const resolved = resolveWeekItems(day?.items || []);
  const dayCost = resolved.reduce((sum, dish) => sum + dish.totalCost, 0);

  return `
    <article class="week-card ${isToday ? 'week-card--today' : ''}">
      <div class="week-day-head">
        <div class="week-day-name">周${label}${isToday ? ' · 今天' : ''}</div>
        <div class="week-day-date">${key.slice(5)}</div>
      </div>

      <div class="week-day-items">
        ${
          resolved.length
            ? resolved
                .map(
                  (dish) => `
            <div class="week-dish">
              ${
                dish.imageData
                  ? `<img class="week-dish-img" src="${dish.imageData}" alt="${escapeHtml(dish.name)}" data-action="preview-image" data-image="${dish.imageData}" />`
                  : `<div class="week-dish-img week-dish-img--empty">${escapeHtml(dish.name.slice(0, 1))}</div>`
              }
              <div class="week-dish-info">
                <div class="week-dish-name">${escapeHtml(dish.name)}</div>
                <div class="dish-meta">¥${Number(dish.cost || 0).toFixed(2)} × ${dish.quantity} = ¥${dish.totalCost.toFixed(2)}</div>
              </div>
              <div class="qty-box">
                <button data-action="week-qty-down" data-key="${key}" data-id="${dish.id}" data-qty="${dish.quantity}">-</button>
                <span>${dish.quantity}</span>
                <button data-action="week-qty-up" data-key="${key}" data-id="${dish.id}" data-qty="${dish.quantity}">+</button>
              </div>
              <button class="week-dish-remove" data-action="week-remove" data-key="${key}" data-id="${dish.id}">×</button>
            </div>`,
                )
                .join('')
            : '<div class="week-empty">还没有安排</div>'
        }
      </div>

      <div class="week-day-foot">
        <span class="week-day-cost">小计 ¥${dayCost.toFixed(2)}</span>
        <div class="week-day-actions">
          <button data-action="week-add" data-key="${key}">加菜</button>
          ${resolved.length ? `<button class="primary-btn" data-action="week-generate" data-key="${key}">生成清单</button>` : ''}
        </div>
      </div>
    </article>
  `;
}

function renderWeekPicker() {
  const filtered = state.dishes.filter((dish) => {
    const matchesCategory =
      state.weekFilterCategory === '全部' || dish.category === state.weekFilterCategory;
    const keyword = state.weekKeyword.trim().toLowerCase();
    const matchesKeyword =
      !keyword ||
      [dish.name, dish.review, dish.note, dish.category, ...(dish.tags || [])]
        .join(' ')
        .toLowerCase()
        .includes(keyword);
    return matchesCategory && matchesKeyword;
  });

  return `
    <div class="modal-backdrop" data-action="close-week-picker">
      <div class="modal">
        <div class="section-header">
          <div>
            <h2>选择菜品加入这天</h2>
            <p>点一下即可加入，可继续加多道菜。</p>
          </div>
          <button class="primary-btn" data-action="close-week-picker">完成</button>
        </div>

        <div class="form-grid">
          <input class="search-input" data-field="weekKeyword" placeholder="搜索菜名、标签、备注" value="${escapeHtml(state.weekKeyword)}" />
        </div>

        <div class="category-list">
          ${['全部', ...state.categories]
            .map(
              (category) => `
                <button class="category-chip ${state.weekFilterCategory === category ? 'category-chip--active' : ''}" data-action="week-pick-category" data-category="${escapeHtml(category)}">
                  ${escapeHtml(category)}
                </button>
              `,
            )
            .join('')}
        </div>

        <div class="card-grid week-picker-grid">
          ${
            filtered.length
              ? filtered
                  .map(
                    (dish) => `
              <button class="week-pick-item" data-action="week-pick-dish" data-id="${dish.id}">
                ${
                  dish.imageData
                    ? `<img src="${dish.imageData}" alt="${escapeHtml(dish.name)}" />`
                    : `<div class="week-pick-img--empty">${escapeHtml(dish.name.slice(0, 1))}</div>`
                }
                <span class="week-pick-name">${escapeHtml(dish.name)}</span>
                <span class="week-pick-meta">¥${Number(dish.cost || 0).toFixed(2)} · 已点 ${dish.orderCount}</span>
              </button>`,
                  )
                  .join('')
              : '<div class="empty-card">没有匹配的菜。</div>'
          }
        </div>
      </div>
    </div>
  `;
}

function renderStats() {
  const dishes = state.dishes;
  const checklists = state.checklists;
  const totalDishes = dishes.length;
  const totalCookTimes = dishes.reduce((sum, dish) => sum + (Number(dish.orderCount) || 0), 0);
  const totalSpend = dishes.reduce(
    (sum, dish) => sum + Number(dish.cost || 0) * (Number(dish.orderCount) || 0),
    0,
  );
  const totalChecklists = checklists.length;

  const top = [...dishes]
    .sort((left, right) => (Number(right.orderCount) || 0) - (Number(left.orderCount) || 0))
    .slice(0, 10);
  const maxOrder = Math.max(1, ...top.map((dish) => Number(dish.orderCount) || 0));

  const catCount = {};
  dishes.forEach((dish) => {
    catCount[dish.category] = (catCount[dish.category] || 0) + 1;
  });
  const catEntries = Object.entries(catCount).sort((left, right) => right[1] - left[1]);
  const maxCat = Math.max(1, ...catEntries.map((entry) => entry[1]));

  const catSpend = {};
  dishes.forEach((dish) => {
    catSpend[dish.category] = (catSpend[dish.category] || 0) + Number(dish.cost || 0) * (Number(dish.orderCount) || 0);
  });
  const catSpendEntries = Object.entries(catSpend).sort((left, right) => right[1] - left[1]);
  const maxSpend = Math.max(1, ...catSpendEntries.map((entry) => entry[1]));

  const recent = [...checklists].sort((left, right) => left.generatedAt - right.generatedAt).slice(-12);
  const maxChecklistCost = Math.max(1, ...recent.map((item) => Number(item.totalCost) || 0));
  const avgPerPerson = checklists.length
    ? checklists.reduce((sum, item) => sum + (Number(item.totalCost) || 0) / (Number(item.dinerCount) || 1), 0) /
      checklists.length
    : 0;

  return `
    <section class="panel">
      <div class="section-header">
        <div>
          <h2>统计看板</h2>
          <p>基于菜品库与聚餐清单自动汇总，数据都保存在本机。</p>
        </div>
      </div>
      <div class="stats-grid">
        <article class="stat-card"><strong>${totalDishes}</strong><span>菜品总数</span></article>
        <article class="stat-card"><strong>${totalCookTimes}</strong><span>累计做菜次数</span></article>
        <article class="stat-card"><strong>¥${totalSpend.toFixed(2)}</strong><span>累计花费估算</span></article>
        <article class="stat-card"><strong>${totalChecklists}</strong><span>聚餐次数</span></article>
      </div>
    </section>

    <section class="panel">
      <div class="section-header"><div><h2>最爱榜单</h2><p>按做菜次数排序的前十道菜。</p></div></div>
      ${
        top.length
          ? `<div class="bar-list">${top
              .map(
                (dish) => `
            <div class="bar-row">
              <span class="bar-label">${escapeHtml(dish.name)}</span>
              <div class="bar-track"><div class="bar-fill" style="width:${((Number(dish.orderCount) || 0) / maxOrder) * 100}%"></div></div>
              <span class="bar-value">${Number(dish.orderCount) || 0} 次</span>
            </div>`,
              )
              .join('')}</div>`
          : '<div class="empty-card">还没有菜品数据。</div>'
      }
    </section>

    <section class="panel">
      <div class="section-header"><div><h2>分类分布</h2><p>各分类下的菜品数量。</p></div></div>
      <div class="bar-list">
        ${catEntries
          .map(
            ([name, count]) => `
          <div class="bar-row">
            <span class="bar-label">${escapeHtml(name)}</span>
            <div class="bar-track"><div class="bar-fill bar-fill--olive" style="width:${(count / maxCat) * 100}%"></div></div>
            <span class="bar-value">${count} 道</span>
          </div>`,
          )
          .join('')}
      </div>
    </section>

    <section class="panel">
      <div class="section-header"><div><h2>花费分布</h2><p>各分类「成本 × 做菜次数」的累计估算。</p></div></div>
      <div class="bar-list">
        ${catSpendEntries
          .map(
            ([name, spend]) => `
          <div class="bar-row">
            <span class="bar-label">${escapeHtml(name)}</span>
            <div class="bar-track"><div class="bar-fill bar-fill--berry" style="width:${(spend / maxSpend) * 100}%"></div></div>
            <span class="bar-value">¥${Number(spend).toFixed(2)}</span>
          </div>`,
          )
          .join('')}
      </div>
    </section>

    <section class="panel">
      <div class="section-header"><div><h2>聚餐花费趋势</h2><p>最近 ${recent.length} 次聚餐的金额与人均。</p></div></div>
      <div class="stats-grid">
        <article class="stat-card"><strong>¥${avgPerPerson.toFixed(2)}</strong><span>人均花费（均值）</span></article>
      </div>
      ${
        recent.length
          ? `<div class="bar-list">${recent
              .map(
                (item) => `
            <div class="bar-row">
              <span class="bar-label">${formatDateTime(item.generatedAt).slice(0, 10)}</span>
              <div class="bar-track"><div class="bar-fill bar-fill--ocean" style="width:${(Number(item.totalCost) || 0) / maxChecklistCost * 100}%"></div></div>
              <span class="bar-value">¥${Number(item.totalCost || 0).toFixed(2)} · 人均 ¥${(Number(item.totalCost || 0) / (Number(item.dinerCount) || 1)).toFixed(2)}</span>
            </div>`,
              )
              .join('')}</div>`
          : '<div class="empty-card">还没有聚餐清单。</div>'
      }
    </section>
  `;
}

function renderDishForm() {
  if (!state.dishDraft) {
    return '';
  }

  return `
    <div class="modal-backdrop" data-action="close-dish-form">
      <div class="modal" data-stop-click="true">
        <div class="section-header">
          <div>
            <h2>${state.dishDraft.id ? '编辑菜品' : '新增菜品'}</h2>
            <p>本地版会把图片和数据一起保存在本机，可导出迁移。</p>
          </div>
          <button data-action="close-dish-form">关闭</button>
        </div>

        <div class="form-stack">
          <label class="form-field">
            <span>菜名</span>
            <input data-dish-field="name" value="${escapeHtml(state.dishDraft.name)}" />
          </label>

          <div class="panel subtle-panel">
            <div class="field-title">分类</div>
            <div class="inline-wrap">
              ${state.categories
                .map(
                  (category) => `
                    <button class="chip ${state.dishDraft.category === category ? 'chip--active' : ''}" data-action="choose-dish-category" data-category="${escapeHtml(category)}">
                      ${escapeHtml(category)}
                    </button>
                  `,
                )
                .join('')}
            </div>
            <div class="inline-form">
              <input data-field="categoryInput" placeholder="新增或重命名分类" value="${escapeHtml(state.categoryInput)}" />
              <button data-action="save-category">${state.categoryEditTarget ? '更新' : '新增'}</button>
            </div>
            <div class="manage-list">
              ${state.categories
                .map(
                  (category) => `
                    <div class="manage-row">
                      <span>${escapeHtml(category)}</span>
                      <div class="manage-actions">
                        <button data-action="edit-category" data-category="${escapeHtml(category)}">重命名</button>
                        <button data-action="delete-category" data-category="${escapeHtml(category)}">删除</button>
                      </div>
                    </div>
                  `,
                )
                .join('')}
            </div>
          </div>

          <div class="panel subtle-panel">
            <div class="field-title">标签</div>
            <div class="inline-wrap">
              ${state.tags
                .map(
                  (tag) => `
                    <button class="tag tag--${tag.color} ${state.dishDraft.tags.includes(tag.name) ? 'tag--active' : ''}" data-action="toggle-dish-tag" data-tag="${escapeHtml(tag.name)}">
                      ${escapeHtml(tag.name)}
                    </button>
                  `,
                )
                .join('')}
            </div>
            <div class="inline-form">
              <input data-field="newTagName" placeholder="新增标签" value="${escapeHtml(state.newTagName)}" />
              <button data-action="save-tag">新增</button>
            </div>
            <div class="inline-wrap">
              ${TAG_COLOR_GROUPS.map(
                (group) => `
                  <button class="color-dot color-dot--${group.key} ${state.newTagColor === group.key ? 'color-dot--selected' : ''}" data-action="select-tag-color" data-color="${group.key}" title="${group.label}"></button>
                `,
              ).join('')}
            </div>
            <div class="manage-list">
              ${state.tags
                .map(
                  (tag) => `
                    <div class="manage-row">
                      <span class="tag tag--${tag.color}">${escapeHtml(tag.name)}</span>
                      <button data-action="delete-tag" data-tag="${escapeHtml(tag.name)}">删除</button>
                    </div>
                  `,
                )
                .join('')}
            </div>
          </div>

          <label class="form-field">
            <span>推荐度</span>
            <input type="range" min="1" max="5" step="1" data-dish-field="rating" value="${Number(state.dishDraft.rating || 4)}" />
          </label>

          <label class="form-field">
            <span>评价</span>
            <textarea data-dish-field="review">${escapeHtml(state.dishDraft.review)}</textarea>
          </label>

          <label class="form-field">
            <span>备注</span>
            <textarea data-dish-field="note">${escapeHtml(state.dishDraft.note)}</textarea>
          </label>

          <label class="form-field">
            <span>成本金额</span>
            <input type="number" step="0.01" min="0" data-dish-field="cost" value="${escapeHtml(state.dishDraft.cost)}" />
          </label>

          <label class="form-field">
            <span>图片</span>
            <input type="file" accept="image/*" data-action="dish-image-input" />
          </label>
          ${
            state.dishDraft.imageData
              ? `<img class="form-preview" src="${state.dishDraft.imageData}" alt="菜品图片" data-action="preview-image" data-image="${state.dishDraft.imageData}" />`
              : ''
          }

          <div class="footer-bar">
            <button class="primary-btn" data-action="submit-dish">保存菜品</button>
          </div>
        </div>
      </div>
    </div>
  `;
}

function render() {
  const content =
    state.activeTab === 'library'
      ? renderLibrary()
      : state.activeTab === 'menu'
      ? renderMenu()
      : state.activeTab === 'weekly'
      ? renderWeekly()
      : state.activeTab === 'stats'
      ? renderStats()
      : renderChecklists();

  app.innerHTML = `
    <div class="app-shell">
      ${renderHeader()}
      ${renderTabs()}
      <main class="main-content ${state.busy ? 'main-content--busy' : ''}">
        ${content}
      </main>
      ${state.dishDraft ? renderDishForm() : ''}
      ${state.mergePreview ? renderMergePreview() : ''}
      ${state.weekPickerDay ? renderWeekPicker() : ''}
      <input type="file" id="backup-import-input" accept="application/json" hidden />
      <input type="file" id="backup-merge-input" accept="application/json" hidden />
    </div>
  `;
}

function renderMergePreview() {
  const { summary, details } = state.mergePreview;
  const hasChanges =
    summary.addedDishes + summary.updatedDishes + summary.addedCategories + summary.addedTags + summary.addedChecklists > 0;

  const addedDishRows = details.addedDishes.length
    ? details.addedDishes
        .map(
          (dish) => `
            <li class="merge-row">
              <span class="merge-name">${escapeHtml(dish.name)}</span>
              <span class="merge-meta">新增 · ${escapeHtml(dish.category || '')}</span>
              ${dish.willHaveImage ? '<span class="merge-img" title="含图片">📷</span>' : ''}
            </li>`,
        )
        .join('')
    : '<li class="merge-empty">无</li>';

  const mergedDishRows = details.mergedDishes.length
    ? details.mergedDishes
        .map(
          (dish) => `
            <li class="merge-row">
              <span class="merge-name">${escapeHtml(dish.name)}</span>
              <span class="merge-meta">
                点单 ${dish.fromOrderCount}→${dish.toOrderCount} 次${
            dish.addedTags.length ? ' · 标签 +' + escapeHtml(dish.addedTags.join('、')) : ''
          } · 推荐 ${dish.fromRating}/5→${dish.toRating}/5
              </span>
              ${dish.willHaveImage ? '<span class="merge-img" title="含图片">📷</span>' : ''}
            </li>`,
        )
        .join('')
    : '<li class="merge-empty">无</li>';

  const checklistRows = details.addedChecklists.length
    ? details.addedChecklists
        .map(
          (item) => `
            <li class="merge-row">
              <span class="merge-name">${escapeHtml(item.occasion)}</span>
              <span class="merge-meta">${formatDateTime(item.generatedAt)} · ${item.dinerCount} 人 · ¥${item.totalCost.toFixed(2)}</span>
            </li>`,
        )
        .join('')
    : '<li class="merge-empty">无</li>';

  return `
    <div class="modal-backdrop" data-action="close-merge-preview">
      <div class="modal">
        <div class="section-header">
          <div>
            <h2>合并预览</h2>
            <p>当前设备的数据不会被清空，下方是合并后将要发生的变化（图片也会一并合并）。</p>
          </div>
          <button data-action="close-merge-preview">关闭</button>
        </div>

        ${
          hasChanges
            ? ''
            : '<div class="empty-card">这份备份与当前数据没有可合并的新内容。</div>'
        }

        <div class="merge-section">
          <div class="field-title">新增菜品（${summary.addedDishes}）</div>
          <ul class="merge-list">${addedDishRows}</ul>
        </div>

        <div class="merge-section">
          <div class="field-title">合并已有菜品（${summary.updatedDishes}）</div>
          <ul class="merge-list">${mergedDishRows}</ul>
        </div>

        <div class="merge-section">
          <div class="field-title">新增分类 / 标签 / 历史清单</div>
          <ul class="merge-list">
            <li class="merge-row"><span class="merge-name">分类</span><span class="merge-meta">${
              details.addedCategories.length ? escapeHtml(details.addedCategories.join('、')) : '无'
            }</span></li>
            <li class="merge-row"><span class="merge-name">标签</span><span class="merge-meta">${
              details.addedTags.length ? escapeHtml(details.addedTags.join('、')) : '无'
            }</span></li>
            <li class="merge-row"><span class="merge-name">历史清单</span><span class="merge-meta">新增 ${summary.addedChecklists} 份${
              summary.duplicateChecklists ? ` · 已跳过重复 ${summary.duplicateChecklists} 份` : ''
            }</span></li>
          </ul>
        </div>

        ${
          details.addedChecklists.length
            ? `
          <div class="merge-section">
            <div class="field-title">新增的历史清单明细</div>
            <ul class="merge-list">${checklistRows}</ul>
          </div>`
            : ''
        }

        <div class="note-box">提示：请勿重复合并同一份备份，否则点单次数会重复累加；重复的历史清单会被自动跳过。</div>

        <div class="footer-bar">
          <button class="primary-btn" data-action="confirm-merge" ${hasChanges ? '' : 'disabled'}>确认合并</button>
          <button data-action="cancel-merge">取消</button>
        </div>
      </div>
    </div>
  `;
}

function buildChecklistText(checklist) {
  const lines = [
    `聚餐主题：${checklist.occasion}`,
    `用餐人数：${checklist.dinerCount} 人`,
    `菜单说明：${checklist.note || '暂无备注'}`,
    `总金额：¥${Number(checklist.totalCost || 0).toFixed(2)}`,
    '',
    '本次计划做的菜：',
  ];

  checklist.items.forEach((item, index) => {
    lines.push(
      `${index + 1}. ${item.name} x${item.quantity} · 单份 ¥${Number(item.cost || 0).toFixed(2)} · 小计 ¥${Number(item.totalCost || 0).toFixed(2)}`,
    );
  });

  return lines.join('\n');
}

async function handleAction(target) {
  const actionTarget = target.closest('[data-action]');
  if (!actionTarget) {
    return;
  }

  const action = actionTarget.dataset.action;

  if (action === 'close-dish-form') {
    state.dishDraft = null;
    render();
    return;
  }

  if (action === 'open-dish-form') {
    state.editingDishId = null;
    state.dishDraft = null;
    state.categoryInput = '';
    state.categoryEditTarget = '';
    state.newTagName = '';
    ensureDishDraft();
    render();
    return;
  }

  if (action === 'switch-category') {
    state.activeCategory = actionTarget.dataset.category;
    render();
    return;
  }

  if (action === 'preview-image') {
    const image = actionTarget.dataset.image;
    if (image) {
      window.open(image, '_blank', 'noopener,noreferrer');
    }
    return;
  }

  if (action === 'add-to-menu') {
    await addDishToMenu(actionTarget.dataset.id);
    await refreshData();
    render();
    return;
  }

  if (action === 'delete-dish') {
    const name = actionTarget.dataset.name;
    if (!window.confirm(`确定要删除「${name}」吗？`)) {
      return;
    }
    await deleteDish(actionTarget.dataset.id);
    await refreshData();
    render();
    return;
  }

  if (action === 'edit-dish') {
    const dish = state.dishes.find((item) => item.id === actionTarget.dataset.id);
    if (!dish) {
      return;
    }
    state.dishDraft = {
      ...dish,
      cost: String(Number(dish.cost || 0)),
    };
    state.categoryInput = '';
    state.categoryEditTarget = '';
    render();
    return;
  }

  if (action === 'choose-dish-category') {
    ensureDishDraft();
    state.dishDraft.category = actionTarget.dataset.category;
    render();
    return;
  }

  if (action === 'edit-category') {
    state.categoryEditTarget = actionTarget.dataset.category;
    state.categoryInput = actionTarget.dataset.category;
    render();
    return;
  }

  if (action === 'save-category') {
    const name = state.categoryInput.trim();
    if (!name) {
      window.alert('请先输入分类名。');
      return;
    }
    if (state.categoryEditTarget) {
      await renameCategory(state.categoryEditTarget, name);
      if (state.dishDraft?.category === state.categoryEditTarget) {
        state.dishDraft.category = name;
      }
    } else {
      await addCategory(name);
      if (state.dishDraft) {
        state.dishDraft.category = name;
      }
    }
    state.categoryEditTarget = '';
    state.categoryInput = '';
    await refreshData();
    render();
    return;
  }

  if (action === 'delete-category') {
    const category = actionTarget.dataset.category;
    if (!window.confirm(`确定要删除分类「${category}」吗？`)) {
      return;
    }
    await deleteCategory(category);
    await refreshData();
    if (state.dishDraft?.category === category) {
      state.dishDraft.category = state.categories[0] || '未分类';
    }
    render();
    return;
  }

  if (action === 'toggle-dish-tag') {
    ensureDishDraft();
    const tag = actionTarget.dataset.tag;
    state.dishDraft.tags = state.dishDraft.tags.includes(tag)
      ? state.dishDraft.tags.filter((item) => item !== tag)
      : [...state.dishDraft.tags, tag];
    render();
    return;
  }

  if (action === 'select-tag-color') {
    state.newTagColor = actionTarget.dataset.color;
    render();
    return;
  }

  if (action === 'save-tag') {
    const name = state.newTagName.trim();
    if (!name) {
      window.alert('请先输入标签名。');
      return;
    }
    await addTag({
      name,
      color: state.newTagColor,
    });
    if (state.dishDraft && !state.dishDraft.tags.includes(name)) {
      state.dishDraft.tags.push(name);
    }
    state.newTagName = '';
    await refreshData();
    render();
    return;
  }

  if (action === 'delete-tag') {
    const tag = actionTarget.dataset.tag;
    if (!window.confirm(`确定要删除标签「${tag}」吗？`)) {
      return;
    }
    await deleteTag(tag);
    if (state.dishDraft) {
      state.dishDraft.tags = state.dishDraft.tags.filter((item) => item !== tag);
    }
    await refreshData();
    render();
    return;
  }

  if (action === 'submit-dish') {
    ensureDishDraft();
    if (!state.dishDraft.name.trim()) {
      window.alert('请先填写菜名。');
      return;
    }
    const cost = Number(state.dishDraft.cost);
    if (Number.isNaN(cost) || cost < 0) {
      window.alert('成本金额请填写 0 或更大的数字。');
      return;
    }

    await saveDish({
      ...state.dishDraft,
      cost,
    });
    state.dishDraft = null;
    await refreshData();
    render();
    return;
  }

  if (action === 'menu-qty-up' || action === 'menu-qty-down') {
    const currentQty = Number(actionTarget.dataset.qty);
    const nextQty = action === 'menu-qty-up' ? currentQty + 1 : currentQty - 1;
    await updateMenuItemQuantity(actionTarget.dataset.id, nextQty);
    await refreshData();
    render();
    return;
  }

  if (action === 'clear-menu') {
    if (!window.confirm('确定要清空本次菜单吗？')) {
      return;
    }
    await clearMenuDraft();
    await refreshData();
    render();
    return;
  }

  if (action === 'generate-checklist') {
    await saveMenuDraft(state.menuDraft);
    const checklist = await generateChecklistFromDraft();
    if (!checklist) {
      window.alert('请先加入至少一道菜。');
      return;
    }
    await refreshData();
    state.activeTab = 'checklists';
    state.selectedChecklistId = checklist.id;
    render();
    return;
  }

  if (action === 'open-checklist') {
    state.selectedChecklistId = actionTarget.dataset.id;
    render();
    return;
  }

  if (action === 'copy-checklist') {
    const checklist = state.checklists.find((item) => item.id === actionTarget.dataset.id);
    if (!checklist) {
      return;
    }
    await navigator.clipboard.writeText(buildChecklistText(checklist));
    window.alert('清单已复制。');
    return;
  }

  if (action === 'checklist-qty-up' || action === 'checklist-qty-down') {
    const currentQty = Number(actionTarget.dataset.qty);
    const nextQty = action === 'checklist-qty-up' ? currentQty + 1 : currentQty - 1;
    await updateChecklistItemQuantity(
      actionTarget.dataset.checklist,
      actionTarget.dataset.id,
      nextQty,
    );
    await refreshData();
    render();
    return;
  }

  if (action === 'week-prev') {
    state.weekOffset -= 1;
    render();
    return;
  }

  if (action === 'week-next') {
    state.weekOffset += 1;
    render();
    return;
  }

  if (action === 'week-today') {
    state.weekOffset = 0;
    render();
    return;
  }

  if (action === 'week-add') {
    state.weekPickerDay = actionTarget.dataset.key;
    state.weekKeyword = '';
    state.weekFilterCategory = '全部';
    render();
    return;
  }

  if (action === 'close-week-picker') {
    if (action === 'close-week-picker' && target !== actionTarget) {
      return;
    }
    state.weekPickerDay = null;
    render();
    return;
  }

  if (action === 'week-pick-category') {
    state.weekFilterCategory = actionTarget.dataset.category;
    render();
    return;
  }

  if (action === 'week-pick-dish') {
    await addDishToWeek(state.weekPickerDay, actionTarget.dataset.id);
    await refreshData();
    render();
    return;
  }

  if (action === 'week-qty-up' || action === 'week-qty-down') {
    const currentQty = Number(actionTarget.dataset.qty);
    const nextQty = action === 'week-qty-up' ? currentQty + 1 : currentQty - 1;
    await updateWeekItemQuantity(actionTarget.dataset.key, actionTarget.dataset.id, nextQty);
    await refreshData();
    render();
    return;
  }

  if (action === 'week-remove') {
    await removeDishFromWeek(actionTarget.dataset.key, actionTarget.dataset.id);
    await refreshData();
    render();
    return;
  }

  if (action === 'week-generate') {
    const checklist = await generateChecklistFromWeek(actionTarget.dataset.key);
    if (!checklist) {
      window.alert('这一天还没有安排菜品。');
      return;
    }
    await refreshData();
    state.activeTab = 'checklists';
    state.selectedChecklistId = checklist.id;
    render();
    return;
  }

  if (action === 'week-generate-all') {
    const checklist = await generateChecklistFromWeek('all');
    if (!checklist) {
      window.alert('本周还没有安排任何菜品。');
      return;
    }
    await refreshData();
    state.activeTab = 'checklists';
    state.selectedChecklistId = checklist.id;
    render();
    return;
  }

  if (action === 'open-export') {
    const snapshot = await exportBackup();
    downloadJson(`meal-diary-backup-${Date.now()}.json`, snapshot);
    return;
  }

  if (action === 'open-import') {
    document.querySelector('#backup-import-input')?.click();
  }

  if (action === 'open-merge') {
    document.querySelector('#backup-merge-input')?.click();
  }

  if (action === 'confirm-merge') {
    const backup = state.mergePreview?.backup;
    if (!backup) {
      return;
    }
    setBusy(true);
    try {
      const applied = await mergeImportBackup(backup);
      state.mergePreview = null;
      await refreshData();
      render();
      window.alert(
        `合并完成！\n新增 ${applied.addedDishes} 道菜，合并 ${applied.updatedDishes} 道已有菜，` +
          `并合并了 ${applied.addedCategories} 个分类、${applied.addedTags} 个标签、${applied.addedChecklists} 份历史清单。\n\n` +
          `提示：请勿重复合并同一份备份，否则点单次数会重复累加。`,
      );
    } catch (error) {
      console.error(error);
      window.alert(`合并失败：${error?.message || '请重试'}`);
    } finally {
      setBusy(false);
    }
    return;
  }

  if (action === 'cancel-merge' || action === 'close-merge-preview') {
    // 背景遮罩仅在直接点击遮罩本身时关闭，点击弹窗内部不关闭。
    if (action === 'close-merge-preview' && target !== actionTarget) {
      return;
    }
    state.mergePreview = null;
    render();
    return;
  }
}

async function handleInput(target) {
  if (target.dataset.field === 'keyword') {
    state.keyword = target.value;
    render();
    return;
  }

  if (target.dataset.field === 'weekKeyword') {
    state.weekKeyword = target.value;
    render();
    return;
  }

  if (target.dataset.menuField) {
    state.menuDraft = {
      ...state.menuDraft,
      [target.dataset.menuField]:
        target.dataset.menuField === 'dinerCount' ? Number(target.value || 0) : target.value,
    };
    await saveMenuDraft(state.menuDraft);
    render();
    return;
  }

  if (target.dataset.field === 'categoryInput') {
    state.categoryInput = target.value;
    return;
  }

  if (target.dataset.field === 'newTagName') {
    state.newTagName = target.value;
    return;
  }

  if (target.dataset.dishField) {
    ensureDishDraft();
    state.dishDraft[target.dataset.dishField] = target.value;
    if (target.dataset.dishField === 'rating') {
      state.dishDraft.rating = Number(target.value);
    }
    render();
    return;
  }
}

async function handleChange(target) {
  if (target.dataset.action === 'dish-image-input') {
    const file = target.files?.[0];
    if (!file) {
      return;
    }
    ensureDishDraft();
    state.dishDraft.imageData = await readFileAsDataUrl(file);
    render();
    return;
  }

  if (target.id === 'backup-import-input') {
    const file = target.files?.[0];
    if (!file) {
      return;
    }
    const text = await readFileAsText(file);
    const backup = JSON.parse(text);
    await importBackup(backup);
    await refreshData();
    render();
    target.value = '';
  }

  if (target.id === 'backup-merge-input') {
    const file = target.files?.[0];
    if (!file) {
      return;
    }
    setBusy(true);
    try {
      const text = await readFileAsText(file);
      const backup = JSON.parse(text);
      if (!backup || typeof backup !== 'object' || !backup.data) {
        throw new Error('备份文件格式不正确');
      }
      const localSnapshot = await getAllSnapshot();
      const { summary, details } = computeMergedData(localSnapshot, backup.data);
      state.mergePreview = { backup, summary, details };
      render();
    } catch (error) {
      console.error(error);
      window.alert(`无法读取备份：${error?.message || '文件格式不正确或读取错误'}`);
    } finally {
      setBusy(false);
      target.value = '';
    }
  }
}

document.addEventListener('click', async (event) => {
  const stop = event.target.closest('[data-stop-click="true"]');
  if (stop) {
    return;
  }

  try {
    await handleAction(event.target);
  } catch (error) {
    console.error(error);
    window.alert('操作失败，请重试。');
  }
});

document.addEventListener('input', async (event) => {
  try {
    await handleInput(event.target);
  } catch (error) {
    console.error(error);
  }
});

document.addEventListener('change', async (event) => {
  try {
    await handleChange(event.target);
  } catch (error) {
    console.error(error);
    window.alert('处理文件失败。');
  }
});

document.addEventListener('click', (event) => {
  const tab = event.target.closest('[data-tab]');
  if (!tab) {
    return;
  }
  state.activeTab = tab.dataset.tab;
  render();
});

async function init() {
  setBusy(true);
  await bootstrapLocalData();
  await refreshData();
  setBusy(false);
}

render();
init().catch((error) => {
  console.error(error);
  app.innerHTML = '<div class="empty-card">初始化失败，请刷新重试。</div>';
});
