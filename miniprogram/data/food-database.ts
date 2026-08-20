import type { FoodDatabaseRecord } from '../types/domain'

export const FOOD_DATABASE_SCHEMA_VERSION = 1 as const

export const FOOD_DATABASE_SOURCE = {
  workbook: 'docs/Personal Health Database.xlsx',
  importedOn: '2026-08-20',
  sheets: ['02_FoodDatabase', '02A_CN_FoodCalorieDB'],
} as const

export const LOCAL_FOOD_DATABASE: readonly FoodDatabaseRecord[] = [
  {
    id: 'food_personal_f001',
    source: { dataset: 'personal', sheet: '02_FoodDatabase', row: 2, sourceId: 'F001' },
    name: { zh: '零脂零乳糖希腊酸奶', en: null },
    classification: {
      category: 'Dairy/Protein', foodGroup: 'Dairy', primaryMacroTag: 'Protein',
      secondaryMacroTag: null, brandOrSource: '盒马',
    },
    serving: {
      nutrientBasis: { amount: 100, unit: 'g' }, defaultAmount: 100, defaultUnit: 'g',
      originalLabel: '100g', weightType: 'packaged',
    },
    nutrients: { energyKcal: 59, proteinGrams: 10, carbGrams: 4.5, fatGrams: 0, fiberGrams: null },
    evaluation: null,
    quality: {
      status: 'package-label-verified', statusLabel: '包装营养表确认',
      note: '风味发酵乳；净含量400g；每100g：247kJ≈59kcal，蛋白质10.0g，脂肪0g，碳水4.5g，乳糖0g。原F010内容已合并替换到F001。图片文件：10FE61E2-6F9A-4081-B94F-E861939423BB.jpeg',
    },
  },
  {
    id: 'food_personal_f003',
    source: { dataset: 'personal', sheet: '02_FoodDatabase', row: 3, sourceId: 'F003' },
    name: { zh: '玉米', en: null },
    classification: {
      category: 'Staple/Carb', foodGroup: 'Corn/Grain', primaryMacroTag: 'Carb/Fiber',
      secondaryMacroTag: 'Fiber', brandOrSource: 'Fresh',
    },
    serving: {
      nutrientBasis: { amount: 100, unit: 'g' }, defaultAmount: 100, defaultUnit: 'g',
      originalLabel: '100g edible', weightType: 'edible',
    },
    nutrients: { energyKcal: 112, proteinGrams: 4, carbGrams: 24, fatGrams: 1.2, fiberGrams: 2.7 },
    evaluation: null,
    quality: {
      status: 'general-estimate', statusLabel: '通用估算',
      note: '你记录过240g、330g；330g为带芯生重，需换算可食部。',
    },
  },
  {
    id: 'food_personal_f004',
    source: { dataset: 'personal', sheet: '02_FoodDatabase', row: 4, sourceId: 'F004' },
    name: { zh: '姜柄瓜', en: null },
    classification: {
      category: 'Vegetable', foodGroup: 'Vegetable', primaryMacroTag: 'Fiber/Volume',
      secondaryMacroTag: null, brandOrSource: 'Fresh',
    },
    serving: {
      nutrientBasis: { amount: 100, unit: 'g' }, defaultAmount: 100, defaultUnit: 'g',
      originalLabel: '100g raw', weightType: 'raw',
    },
    nutrients: { energyKcal: 20, proteinGrams: 1, carbGrams: 4, fatGrams: 0.2, fiberGrams: 1.5 },
    evaluation: null,
    quality: {
      status: 'general-estimate', statusLabel: '通用估算',
      note: '你记录过248g、350g；口感粉面但热量低。',
    },
  },
  {
    id: 'food_personal_f005',
    source: { dataset: 'personal', sheet: '02_FoodDatabase', row: 5, sourceId: 'F005' },
    name: { zh: '去皮鸡腿肉', en: null },
    classification: {
      category: 'Protein', foodGroup: 'Poultry', primaryMacroTag: 'Protein',
      secondaryMacroTag: 'Fat', brandOrSource: 'Cooked',
    },
    serving: {
      nutrientBasis: { amount: 100, unit: 'g' }, defaultAmount: 100, defaultUnit: 'g',
      originalLabel: '100g cooked', weightType: 'cooked',
    },
    nutrients: { energyKcal: 170, proteinGrams: 27, carbGrams: 0, fatGrams: 7, fiberGrams: 0 },
    evaluation: null,
    quality: {
      status: 'general-estimate', statusLabel: '通用估算', note: '你记录过熟重180g。',
    },
  },
  {
    id: 'food_personal_f006',
    source: { dataset: 'personal', sheet: '02_FoodDatabase', row: 6, sourceId: 'F006' },
    name: { zh: '虾仁', en: null },
    classification: {
      category: 'Protein', foodGroup: 'Seafood/Shrimp', primaryMacroTag: 'Protein',
      secondaryMacroTag: null, brandOrSource: 'Cooked/peeled',
    },
    serving: {
      nutrientBasis: { amount: 100, unit: 'g' }, defaultAmount: 100, defaultUnit: 'g',
      originalLabel: '100g cooked', weightType: 'cooked',
    },
    nutrients: { energyKcal: 99, proteinGrams: 24, carbGrams: 0.2, fatGrams: 0.3, fiberGrams: 0 },
    evaluation: null,
    quality: {
      status: 'general-estimate', statusLabel: '通用估算', note: '你记录过熟重剥壳后119g。',
    },
  },
  {
    id: 'food_personal_f008',
    source: { dataset: 'personal', sheet: '02_FoodDatabase', row: 7, sourceId: 'F008' },
    name: { zh: '罗氏虾', en: null },
    classification: {
      category: 'Protein', foodGroup: 'Seafood/Shrimp', primaryMacroTag: 'Protein',
      secondaryMacroTag: null, brandOrSource: 'Fresh',
    },
    serving: {
      nutrientBasis: { amount: 100, unit: 'g' }, defaultAmount: 100, defaultUnit: 'g',
      originalLabel: '100g edible', weightType: 'edible',
    },
    nutrients: { energyKcal: 95, proteinGrams: 20, carbGrams: 0, fatGrams: 1, fiberGrams: 0 },
    evaluation: null,
    quality: {
      status: 'general-estimate', statusLabel: '通用估算',
      note: '你问过黑虎虾替换成罗氏虾时的生重。',
    },
  },
  {
    id: 'food_personal_f009',
    source: { dataset: 'personal', sheet: '02_FoodDatabase', row: 8, sourceId: 'F009' },
    name: { zh: '低脂牛奶', en: null },
    classification: {
      category: 'Dairy/Protein', foodGroup: 'Dairy', primaryMacroTag: 'Protein',
      secondaryMacroTag: null, brandOrSource: '待补充品牌',
    },
    serving: {
      nutrientBasis: { amount: 100, unit: 'ml' }, defaultAmount: 100, defaultUnit: 'ml',
      originalLabel: '100ml', weightType: 'liquid',
    },
    nutrients: { energyKcal: null, proteinGrams: null, carbGrams: null, fatGrams: null, fiberGrams: null },
    evaluation: null,
    quality: {
      status: 'pending-package-label', statusLabel: '待营养表确认',
      note: '非原型食物；按具体品牌包装营养成分表记录。',
    },
  },
  {
    id: 'food_personal_f011',
    source: { dataset: 'personal', sheet: '02_FoodDatabase', row: 9, sourceId: 'F011' },
    name: { zh: '冻干巴西莓燕麦碗', en: null },
    classification: {
      category: 'Packaged cereal', foodGroup: 'Grain', primaryMacroTag: 'Mixed',
      secondaryMacroTag: 'Fiber', brandOrSource: '待补充品牌',
    },
    serving: {
      nutrientBasis: { amount: 100, unit: 'g' }, defaultAmount: 50, defaultUnit: 'g',
      originalLabel: '50g', weightType: 'packaged',
    },
    nutrients: { energyKcal: 395, proteinGrams: 12, carbGrams: 52, fatGrams: 12.8, fiberGrams: 11.6 },
    evaluation: null,
    quality: {
      status: 'package-label-verified', statusLabel: '包装营养表确认',
      note: '净含量300g（50g×6）；每50g：827kJ≈198kcal，蛋白质6.0g，脂肪6.4g，碳水26.0g，膳食纤维5.8g。已换算为每100g。图片文件：E2855539-099B-4994-AE0D-AC7B463E858D.jpeg',
    },
  },
  {
    id: 'food_personal_f012',
    source: { dataset: 'personal', sheet: '02_FoodDatabase', row: 10, sourceId: 'F012' },
    name: { zh: '全麦吐司面包', en: null },
    classification: {
      category: 'Bread/Staple', foodGroup: 'Grain', primaryMacroTag: 'Carb',
      secondaryMacroTag: 'Fiber', brandOrSource: '藩舍食品',
    },
    serving: {
      nutrientBasis: { amount: 100, unit: 'g' }, defaultAmount: 100, defaultUnit: 'g',
      originalLabel: '100g', weightType: 'packaged',
    },
    nutrients: { energyKcal: 285, proteinGrams: 8.1, carbGrams: 50.1, fatGrams: 4, fiberGrams: 7 },
    evaluation: null,
    quality: {
      status: 'package-label-verified', statusLabel: '包装营养表确认',
      note: '净含量420g；每100g：1193kJ≈285kcal，蛋白质8.1g，脂肪4.0g，碳水50.1g，膳食纤维7.0g，钠308mg。图片文件：B5FF6320-6F83-4AE5-8852-73E4BD7CD93E.jpeg',
    },
  },
  {
    id: 'food_personal_f013',
    source: { dataset: 'personal', sheet: '02_FoodDatabase', row: 11, sourceId: 'F013' },
    name: { zh: '12度浓醇豆浆', en: null },
    classification: {
      category: 'Beverage/Protein', foodGroup: 'Beverage', primaryMacroTag: 'Protein',
      secondaryMacroTag: 'Fat', brandOrSource: '盒马',
    },
    serving: {
      nutrientBasis: { amount: 100, unit: 'ml' }, defaultAmount: 100, defaultUnit: 'ml',
      originalLabel: '100ml', weightType: 'liquid',
    },
    nutrients: { energyKcal: 56, proteinGrams: 5.3, carbGrams: 3.7, fatGrams: 2.2, fiberGrams: null },
    evaluation: null,
    quality: {
      status: 'package-label-verified', statusLabel: '包装营养表确认',
      note: '每100ml：234kJ≈56kcal，蛋白质5.3g，脂肪2.2g，碳水3.7g，钠0mg。配料：水、非转基因大豆（添加量≥21%）。图片文件：AB17A671-39C3-4BA5-B30E-562A6F054111.jpeg',
    },
  },
  {
    id: 'food_personal_f015',
    source: { dataset: 'personal', sheet: '02_FoodDatabase', row: 12, sourceId: 'F015' },
    name: { zh: '好哩 榛果黑芝麻燕麦麸皮', en: null },
    classification: {
      category: 'Packaged cereal', foodGroup: 'Oat bran/Cereal', primaryMacroTag: 'Carb',
      secondaryMacroTag: 'Fiber/Fat', brandOrSource: '好哩',
    },
    serving: {
      nutrientBasis: { amount: 100, unit: 'g' }, defaultAmount: 40, defaultUnit: 'g',
      originalLabel: '40g', weightType: 'packaged',
    },
    nutrients: { energyKcal: 417, proteinGrams: 16, carbGrams: 51.3, fatGrams: 14.3, fiberGrams: 9.8 },
    evaluation: null,
    quality: {
      status: 'package-label-verified', statusLabel: '包装营养表确认',
      note: '净含量40g；每份40g：699kJ≈167kcal，蛋白质6.4g，脂肪5.7g，碳水20.5g，膳食纤维3.9g，钠15mg，钙67mg，铁1.8mg。已换算为每100g。配料含燕麦麸皮、燕麦片、豆浆粉、黑芝麻粉、榛子、黑豆粉、黑米粉等。',
    },
  },
  {
    id: 'food_cn_cn001',
    source: { dataset: 'cn-reference', sheet: '02A_CN_FoodCalorieDB', row: 2, sourceId: 'CN001' },
    name: { zh: '玉米', en: 'Fresh corn kernels' },
    classification: {
      category: null, foodGroup: 'Grain', primaryMacroTag: 'Carb',
      secondaryMacroTag: null, brandOrSource: null,
    },
    serving: {
      nutrientBasis: { amount: 100, unit: 'g' }, defaultAmount: 100, defaultUnit: 'g',
      originalLabel: '100g', weightType: 'edible-cooked',
    },
    nutrients: { energyKcal: 112, proteinGrams: 4, carbGrams: 24, fatGrams: 1.2, fiberGrams: 2.7 },
    evaluation: { gi: 52, glycemicLoad: 12.5, satietyScore: 4, fatLossGrade: 'A' },
    quality: {
      status: 'prototype-reference', statusLabel: '原型参考库',
      note: '原型食物标准库：接近中国食物成分表口径；GI/GL为常见估算；按可食部，带芯重量需折算。',
    },
  },
  {
    id: 'food_cn_cn002',
    source: { dataset: 'cn-reference', sheet: '02A_CN_FoodCalorieDB', row: 3, sourceId: 'CN002' },
    name: { zh: '红薯', en: 'Sweet potato' },
    classification: {
      category: null, foodGroup: 'Tuber', primaryMacroTag: 'Carb',
      secondaryMacroTag: null, brandOrSource: null,
    },
    serving: {
      nutrientBasis: { amount: 100, unit: 'g' }, defaultAmount: 100, defaultUnit: 'g',
      originalLabel: '100g', weightType: 'edible-cooked',
    },
    nutrients: { energyKcal: 90, proteinGrams: 1.1, carbGrams: 20.7, fatGrams: 0.2, fiberGrams: 2.2 },
    evaluation: { gi: 63, glycemicLoad: 13, satietyScore: 4, fatLossGrade: 'A' },
    quality: {
      status: 'prototype-reference', statusLabel: '原型参考库',
      note: '原型食物标准库：GI受品种和烹饪方式影响较大；蒸煮优先。',
    },
  },
  {
    id: 'food_cn_cn003',
    source: { dataset: 'cn-reference', sheet: '02A_CN_FoodCalorieDB', row: 4, sourceId: 'CN003' },
    name: { zh: '山药', en: 'Chinese yam' },
    classification: {
      category: null, foodGroup: 'Tuber', primaryMacroTag: 'Carb',
      secondaryMacroTag: null, brandOrSource: null,
    },
    serving: {
      nutrientBasis: { amount: 100, unit: 'g' }, defaultAmount: 100, defaultUnit: 'g',
      originalLabel: '100g', weightType: 'edible-raw',
    },
    nutrients: { energyKcal: 57, proteinGrams: 1.9, carbGrams: 12.4, fatGrams: 0.2, fiberGrams: 0.8 },
    evaluation: { gi: 54, glycemicLoad: 6.7, satietyScore: 4, fatLossGrade: 'A' },
    quality: {
      status: 'prototype-reference', statusLabel: '原型参考库',
      note: '原型食物标准库：按可食部估算；适合替代部分精制主食。',
    },
  },
  {
    id: 'food_cn_cn004',
    source: { dataset: 'cn-reference', sheet: '02A_CN_FoodCalorieDB', row: 5, sourceId: 'CN004' },
    name: { zh: '燕麦片', en: 'Rolled oats' },
    classification: {
      category: null, foodGroup: 'Grain', primaryMacroTag: 'Carb',
      secondaryMacroTag: null, brandOrSource: null,
    },
    serving: {
      nutrientBasis: { amount: 100, unit: 'g' }, defaultAmount: 100, defaultUnit: 'g',
      originalLabel: '100g', weightType: 'raw',
    },
    nutrients: { energyKcal: 377, proteinGrams: 15, carbGrams: 67, fatGrams: 6.7, fiberGrams: 10.6 },
    evaluation: { gi: 55, glycemicLoad: 36.9, satietyScore: 4, fatLossGrade: 'A' },
    quality: {
      status: 'prototype-reference', statusLabel: '原型参考库',
      note: '原型食物标准库：干重；如为包装燕麦，个人食品库以包装营养表优先。',
    },
  },
  {
    id: 'food_cn_cn005',
    source: { dataset: 'cn-reference', sheet: '02A_CN_FoodCalorieDB', row: 6, sourceId: 'CN005' },
    name: { zh: '米饭', en: 'Cooked white rice' },
    classification: {
      category: null, foodGroup: 'Grain', primaryMacroTag: 'Carb',
      secondaryMacroTag: null, brandOrSource: null,
    },
    serving: {
      nutrientBasis: { amount: 100, unit: 'g' }, defaultAmount: 100, defaultUnit: 'g',
      originalLabel: '100g', weightType: 'cooked',
    },
    nutrients: { energyKcal: 116, proteinGrams: 2.6, carbGrams: 25.9, fatGrams: 0.3, fiberGrams: 0.3 },
    evaluation: { gi: 83, glycemicLoad: 21.5, satietyScore: 2, fatLossGrade: 'B' },
    quality: {
      status: 'prototype-reference', statusLabel: '原型参考库',
      note: '原型食物标准库：熟重；减脂期建议称熟重并控制份量。',
    },
  },
  {
    id: 'food_cn_cn006',
    source: { dataset: 'cn-reference', sheet: '02A_CN_FoodCalorieDB', row: 7, sourceId: 'CN006' },
    name: { zh: '去皮鸡腿肉', en: 'Skinless chicken thigh' },
    classification: {
      category: null, foodGroup: 'Poultry', primaryMacroTag: 'Protein',
      secondaryMacroTag: null, brandOrSource: null,
    },
    serving: {
      nutrientBasis: { amount: 100, unit: 'g' }, defaultAmount: 100, defaultUnit: 'g',
      originalLabel: '100g', weightType: 'cooked',
    },
    nutrients: { energyKcal: 170, proteinGrams: 27, carbGrams: 0, fatGrams: 7, fiberGrams: 0 },
    evaluation: { gi: null, glycemicLoad: null, satietyScore: 5, fatLossGrade: 'A' },
    quality: {
      status: 'prototype-reference', statusLabel: '原型参考库',
      note: '原型食物标准库：动物蛋白无GI/GL；熟重估算，你常吃。',
    },
  },
  {
    id: 'food_cn_cn007',
    source: { dataset: 'cn-reference', sheet: '02A_CN_FoodCalorieDB', row: 8, sourceId: 'CN007' },
    name: { zh: '鸡胸肉', en: 'Chicken breast' },
    classification: {
      category: null, foodGroup: 'Poultry', primaryMacroTag: 'Protein',
      secondaryMacroTag: null, brandOrSource: null,
    },
    serving: {
      nutrientBasis: { amount: 100, unit: 'g' }, defaultAmount: 100, defaultUnit: 'g',
      originalLabel: '100g', weightType: 'raw',
    },
    nutrients: { energyKcal: 118, proteinGrams: 24.6, carbGrams: 0, fatGrams: 1.9, fiberGrams: 0 },
    evaluation: { gi: null, glycemicLoad: null, satietyScore: 5, fatLossGrade: 'A+' },
    quality: {
      status: 'prototype-reference', statusLabel: '原型参考库',
      note: '原型食物标准库：动物蛋白无GI/GL；高蛋白低脂。',
    },
  },
  {
    id: 'food_cn_cn008',
    source: { dataset: 'cn-reference', sheet: '02A_CN_FoodCalorieDB', row: 9, sourceId: 'CN008' },
    name: { zh: '虾仁', en: 'Shrimp' },
    classification: {
      category: null, foodGroup: 'Seafood', primaryMacroTag: 'Protein',
      secondaryMacroTag: null, brandOrSource: null,
    },
    serving: {
      nutrientBasis: { amount: 100, unit: 'g' }, defaultAmount: 100, defaultUnit: 'g',
      originalLabel: '100g', weightType: 'cooked',
    },
    nutrients: { energyKcal: 99, proteinGrams: 24, carbGrams: 0.2, fatGrams: 0.3, fiberGrams: 0 },
    evaluation: { gi: 0, glycemicLoad: 0, satietyScore: 5, fatLossGrade: 'A+' },
    quality: {
      status: 'prototype-reference', statusLabel: '原型参考库',
      note: '原型食物标准库：熟重剥壳估算；你常吃。',
    },
  },
  {
    id: 'food_cn_cn009',
    source: { dataset: 'cn-reference', sheet: '02A_CN_FoodCalorieDB', row: 10, sourceId: 'CN009' },
    name: { zh: '罗氏虾', en: 'Giant freshwater prawn' },
    classification: {
      category: null, foodGroup: 'Seafood', primaryMacroTag: 'Protein',
      secondaryMacroTag: null, brandOrSource: null,
    },
    serving: {
      nutrientBasis: { amount: 100, unit: 'g' }, defaultAmount: 100, defaultUnit: 'g',
      originalLabel: '100g', weightType: 'edible-raw',
    },
    nutrients: { energyKcal: 95, proteinGrams: 20, carbGrams: 0, fatGrams: 1, fiberGrams: 0 },
    evaluation: { gi: 0, glycemicLoad: 0, satietyScore: 5, fatLossGrade: 'A+' },
    quality: {
      status: 'prototype-reference', statusLabel: '原型参考库',
      note: '原型食物标准库：按可食部估算；虾壳需折算。',
    },
  },
  {
    id: 'food_cn_cn010',
    source: { dataset: 'cn-reference', sheet: '02A_CN_FoodCalorieDB', row: 11, sourceId: 'CN010' },
    name: { zh: '黑虎虾', en: 'Black tiger shrimp' },
    classification: {
      category: null, foodGroup: 'Seafood', primaryMacroTag: 'Protein',
      secondaryMacroTag: null, brandOrSource: null,
    },
    serving: {
      nutrientBasis: { amount: 100, unit: 'g' }, defaultAmount: 100, defaultUnit: 'g',
      originalLabel: '100g', weightType: 'edible-raw',
    },
    nutrients: { energyKcal: 95, proteinGrams: 21, carbGrams: 0, fatGrams: 1, fiberGrams: 0 },
    evaluation: { gi: 0, glycemicLoad: 0, satietyScore: 5, fatLossGrade: 'A+' },
    quality: {
      status: 'prototype-reference', statusLabel: '原型参考库',
      note: '原型食物标准库：按可食部估算；虾壳需折算。',
    },
  },
  {
    id: 'food_cn_cn011',
    source: { dataset: 'cn-reference', sheet: '02A_CN_FoodCalorieDB', row: 12, sourceId: 'CN011' },
    name: { zh: '鸡蛋', en: 'Egg' },
    classification: {
      category: null, foodGroup: 'Egg', primaryMacroTag: 'Protein',
      secondaryMacroTag: null, brandOrSource: null,
    },
    serving: {
      nutrientBasis: { amount: 100, unit: 'g' }, defaultAmount: 100, defaultUnit: 'g',
      originalLabel: '100g', weightType: 'edible-raw',
    },
    nutrients: { energyKcal: 144, proteinGrams: 13.3, carbGrams: 2.8, fatGrams: 8.8, fiberGrams: 0 },
    evaluation: { gi: 0, glycemicLoad: 0, satietyScore: 4, fatLossGrade: 'A' },
    quality: {
      status: 'prototype-reference', statusLabel: '原型参考库',
      note: '原型食物标准库：按可食部；约2枚鸡蛋可食部接近100g。',
    },
  },
  {
    id: 'food_cn_cn012',
    source: { dataset: 'cn-reference', sheet: '02A_CN_FoodCalorieDB', row: 13, sourceId: 'CN012' },
    name: { zh: '北豆腐', en: 'Firm tofu' },
    classification: {
      category: null, foodGroup: 'Bean', primaryMacroTag: 'Protein',
      secondaryMacroTag: null, brandOrSource: null,
    },
    serving: {
      nutrientBasis: { amount: 100, unit: 'g' }, defaultAmount: 100, defaultUnit: 'g',
      originalLabel: '100g', weightType: 'edible-raw',
    },
    nutrients: { energyKcal: 98, proteinGrams: 12.2, carbGrams: 2, fatGrams: 4.8, fiberGrams: 0.5 },
    evaluation: { gi: 15, glycemicLoad: 0.3, satietyScore: 4, fatLossGrade: 'A' },
    quality: {
      status: 'prototype-reference', statusLabel: '原型参考库',
      note: '原型食物标准库：豆制品GI低；注意烹饪油。',
    },
  },
  {
    id: 'food_cn_cn015',
    source: { dataset: 'cn-reference', sheet: '02A_CN_FoodCalorieDB', row: 14, sourceId: 'CN015' },
    name: { zh: '姜柄瓜', en: 'Local squash' },
    classification: {
      category: null, foodGroup: 'Vegetable', primaryMacroTag: 'FiberVolume',
      secondaryMacroTag: null, brandOrSource: null,
    },
    serving: {
      nutrientBasis: { amount: 100, unit: 'g' }, defaultAmount: 100, defaultUnit: 'g',
      originalLabel: '100g', weightType: 'edible-raw',
    },
    nutrients: { energyKcal: 20, proteinGrams: 1, carbGrams: 4, fatGrams: 0.2, fiberGrams: 1.5 },
    evaluation: { gi: 15, glycemicLoad: 0.6, satietyScore: 5, fatLossGrade: 'A+' },
    quality: {
      status: 'prototype-reference', statusLabel: '原型参考库',
      note: '原型食物标准库：按类似嫩瓜类估算；你常吃，需以当地数据库校准。',
    },
  },
  {
    id: 'food_cn_cn016',
    source: { dataset: 'cn-reference', sheet: '02A_CN_FoodCalorieDB', row: 15, sourceId: 'CN016' },
    name: { zh: '西兰花', en: 'Broccoli' },
    classification: {
      category: null, foodGroup: 'Vegetable', primaryMacroTag: 'FiberVolume',
      secondaryMacroTag: null, brandOrSource: null,
    },
    serving: {
      nutrientBasis: { amount: 100, unit: 'g' }, defaultAmount: 100, defaultUnit: 'g',
      originalLabel: '100g', weightType: 'edible-raw',
    },
    nutrients: { energyKcal: 36, proteinGrams: 4.1, carbGrams: 4.3, fatGrams: 0.6, fiberGrams: 1.6 },
    evaluation: { gi: 15, glycemicLoad: 0.6, satietyScore: 5, fatLossGrade: 'A+' },
    quality: {
      status: 'prototype-reference', statusLabel: '原型参考库',
      note: '原型食物标准库：蔬菜中蛋白密度较好。',
    },
  },
  {
    id: 'food_cn_cn017',
    source: { dataset: 'cn-reference', sheet: '02A_CN_FoodCalorieDB', row: 16, sourceId: 'CN017' },
    name: { zh: '菠菜', en: 'Spinach' },
    classification: {
      category: null, foodGroup: 'Vegetable', primaryMacroTag: 'FiberVolume',
      secondaryMacroTag: null, brandOrSource: null,
    },
    serving: {
      nutrientBasis: { amount: 100, unit: 'g' }, defaultAmount: 100, defaultUnit: 'g',
      originalLabel: '100g', weightType: 'edible-raw',
    },
    nutrients: { energyKcal: 28, proteinGrams: 2.6, carbGrams: 4.5, fatGrams: 0.3, fiberGrams: 1.7 },
    evaluation: { gi: 15, glycemicLoad: 0.7, satietyScore: 5, fatLossGrade: 'A+' },
    quality: {
      status: 'prototype-reference', statusLabel: '原型参考库',
      note: '原型食物标准库：低热量高微量营养素；注意草酸，焯水可降低。',
    },
  },
  {
    id: 'food_cn_cn018',
    source: { dataset: 'cn-reference', sheet: '02A_CN_FoodCalorieDB', row: 17, sourceId: 'CN018' },
    name: { zh: '苹果', en: 'Apple' },
    classification: {
      category: null, foodGroup: 'Fruit', primaryMacroTag: 'Carb',
      secondaryMacroTag: null, brandOrSource: null,
    },
    serving: {
      nutrientBasis: { amount: 100, unit: 'g' }, defaultAmount: 100, defaultUnit: 'g',
      originalLabel: '100g', weightType: 'edible-raw',
    },
    nutrients: { energyKcal: 53, proteinGrams: 0.4, carbGrams: 13.7, fatGrams: 0.2, fiberGrams: 1.7 },
    evaluation: { gi: 36, glycemicLoad: 4.9, satietyScore: 3, fatLossGrade: 'A' },
    quality: {
      status: 'prototype-reference', statusLabel: '原型参考库',
      note: '原型食物标准库：整果优于果汁；水果需计入总碳水。',
    },
  },
  {
    id: 'food_cn_cn019',
    source: { dataset: 'cn-reference', sheet: '02A_CN_FoodCalorieDB', row: 18, sourceId: 'CN019' },
    name: { zh: '蓝莓', en: 'Blueberry' },
    classification: {
      category: null, foodGroup: 'Fruit', primaryMacroTag: 'Carb',
      secondaryMacroTag: null, brandOrSource: null,
    },
    serving: {
      nutrientBasis: { amount: 100, unit: 'g' }, defaultAmount: 100, defaultUnit: 'g',
      originalLabel: '100g', weightType: 'edible-raw',
    },
    nutrients: { energyKcal: 57, proteinGrams: 0.7, carbGrams: 14.5, fatGrams: 0.3, fiberGrams: 2.4 },
    evaluation: { gi: 53, glycemicLoad: 7.7, satietyScore: 3, fatLossGrade: 'A' },
    quality: {
      status: 'prototype-reference', statusLabel: '原型参考库',
      note: '原型食物标准库：适合搭配酸奶；冷冻/鲜果差异较小。',
    },
  },
  {
    id: 'food_cn_cn020',
    source: { dataset: 'cn-reference', sheet: '02A_CN_FoodCalorieDB', row: 19, sourceId: 'CN020' },
    name: { zh: '橄榄油', en: 'Olive oil' },
    classification: {
      category: null, foodGroup: 'Oil', primaryMacroTag: 'Fat',
      secondaryMacroTag: null, brandOrSource: null,
    },
    serving: {
      nutrientBasis: { amount: 100, unit: 'ml' }, defaultAmount: 100, defaultUnit: 'ml',
      originalLabel: '100ml', weightType: 'liquid',
    },
    nutrients: { energyKcal: 884, proteinGrams: 0, carbGrams: 0, fatGrams: 100, fiberGrams: 0 },
    evaluation: { gi: 0, glycemicLoad: 0, satietyScore: 1, fatLossGrade: 'C' },
    quality: {
      status: 'prototype-reference', statusLabel: '原型参考库',
      note: '原型食物标准库：烹饪油热量密度高；建议按g/ml精确记录。',
    },
  },
]

export function hasCompleteMacroNutrition(record: FoodDatabaseRecord): boolean {
  return [
    record.nutrients.proteinGrams,
    record.nutrients.carbGrams,
    record.nutrients.fatGrams,
  ].every((value) => typeof value === 'number' && Number.isFinite(value))
}

export function calculateFoodDatabaseMacroCalories(record: FoodDatabaseRecord): number | null {
  if (!hasCompleteMacroNutrition(record)) return null
  const { proteinGrams, carbGrams, fatGrams } = record.nutrients
  return Math.round((proteinGrams! * 4 + carbGrams! * 4 + fatGrams! * 9 + 1e-9) * 10) / 10
}

export function calculateProteinDensity(record: FoodDatabaseRecord): number | null {
  const { energyKcal, proteinGrams } = record.nutrients
  if (typeof energyKcal !== 'number' || energyKcal <= 0 || typeof proteinGrams !== 'number') return null
  return Math.round((proteinGrams / energyKcal * 100 + 1e-9) * 10) / 10
}
