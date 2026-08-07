export const DEFAULT_CATEGORIES = ['家常菜', '凉菜', '下饭菜', '汤羹', '主食', '甜品', '聚会硬菜'];

export const TAG_COLOR_GROUPS = [
  { key: 'sunset', label: '暖橙' },
  { key: 'olive', label: '青绿' },
  { key: 'berry', label: '莓红' },
  { key: 'ocean', label: '海蓝' },
  { key: 'cocoa', label: '可可' },
];

export const DEFAULT_TAGS = [
  { name: '招牌菜', color: 'sunset' },
  { name: '聚会必备', color: 'berry' },
  { name: '下饭', color: 'cocoa' },
  { name: '清爽', color: 'olive' },
  { name: '快手菜', color: 'ocean' },
  { name: '微辣', color: 'sunset' },
  { name: '高颜值', color: 'berry' },
];

export const DEFAULT_MENU_DRAFT = {
  occasion: '日常吃饭',
  dinerCount: 2,
  note: '',
  items: [],
  updatedAt: Date.now(),
};
