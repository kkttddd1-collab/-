import type { Allergen, PackageOption, PrefCategory, Product, ProductTag, Unit } from "@/domain/types";

/**
 * Каталог продуктов. Цены — ДЕМОНСТРАЦИОННЫЕ ориентиры (ноябрь 2026),
 * не являются актуальными ценами магазинов.
 * Формат упаковки: [размер, цена] или ["loose", шаг, цена за кг/л/шт.].
 */
type PackDef = [number, number] | ["loose", number, number];

interface Def {
  id: string;
  name: string;
  cat: PrefCategory;
  unit: Unit;
  tags?: ProductTag[];
  al?: Allergen[];
  life?: number;
  subs?: string[];
  packs: PackDef[];
}

const D: Def[] = [
  // Мясо
  { id: "pork", name: "Свинина (лопатка)", cat: "meat", unit: "g", tags: ["meat", "animal", "fatty"], life: 4, subs: ["beef", "chicken_thigh"], packs: [[500, 299], [1000, 559]] },
  { id: "beef", name: "Говядина для тушения", cat: "meat", unit: "g", tags: ["meat", "animal"], life: 4, subs: ["pork"], packs: [[400, 399], [800, 769]] },
  { id: "minced_meat", name: "Фарш домашний (свинина-говядина)", cat: "meat", unit: "g", tags: ["meat", "animal", "fatty"], life: 2, subs: ["minced_chicken", "minced_turkey"], packs: [[400, 249], [800, 469]] },
  { id: "sausages", name: "Сосиски молочные", cat: "meat", unit: "g", tags: ["meat", "animal", "fatty"], al: ["milk"], life: 20, subs: [], packs: [[450, 259]] },
  { id: "ham", name: "Ветчина варёная", cat: "meat", unit: "g", tags: ["meat", "animal"], life: 14, packs: [[300, 199]] },
  // Птица
  { id: "chicken_fillet", name: "Филе куриной грудки", cat: "poultry", unit: "g", tags: ["poultry", "animal"], life: 4, subs: ["turkey_fillet"], packs: [[500, 299], [1000, 559]] },
  { id: "chicken_thigh", name: "Бедро куриное", cat: "poultry", unit: "g", tags: ["poultry", "animal", "fatty"], life: 4, subs: ["chicken_drumstick"], packs: [[900, 349]] },
  { id: "chicken_drumstick", name: "Голень куриная", cat: "poultry", unit: "g", tags: ["poultry", "animal"], life: 4, subs: ["chicken_thigh"], packs: [[900, 319]] },
  { id: "turkey_fillet", name: "Филе индейки", cat: "poultry", unit: "g", tags: ["poultry", "animal"], life: 4, subs: ["chicken_fillet"], packs: [[500, 399]] },
  { id: "minced_chicken", name: "Фарш куриный", cat: "poultry", unit: "g", tags: ["poultry", "animal"], life: 2, subs: ["minced_turkey", "minced_meat"], packs: [[400, 199]] },
  { id: "minced_turkey", name: "Фарш из индейки", cat: "poultry", unit: "g", tags: ["poultry", "animal"], life: 2, subs: ["minced_chicken"], packs: [[400, 259]] },
  { id: "chicken_liver", name: "Печень куриная", cat: "poultry", unit: "g", tags: ["poultry", "animal"], life: 3, packs: [[500, 169]] },
  // Рыба
  { id: "pollock", name: "Минтай, филе замороженное", cat: "fish", unit: "g", tags: ["fish", "animal"], al: ["fish"], life: 90, subs: ["hake"], packs: [[400, 259]] },
  { id: "hake", name: "Хек, тушка замороженная", cat: "fish", unit: "g", tags: ["fish", "animal"], al: ["fish"], life: 90, subs: ["pollock"], packs: [[800, 399]] },
  { id: "salmon", name: "Сёмга, филе", cat: "fish", unit: "g", tags: ["fish", "animal", "fatty"], al: ["fish"], life: 5, subs: ["hake"], packs: [[200, 599]] },
  { id: "canned_tuna", name: "Тунец консервированный", cat: "fish", unit: "g", tags: ["fish", "animal"], al: ["fish"], life: 365, packs: [[185, 199]] },
  { id: "herring", name: "Сельдь, филе в масле", cat: "fish", unit: "g", tags: ["fish", "animal", "fatty"], al: ["fish"], life: 30, packs: [[250, 169]] },
  // Морепродукты
  { id: "shrimp", name: "Креветки варёно-мороженые очищенные", cat: "seafood", unit: "g", tags: ["seafood", "animal"], al: ["shellfish"], life: 90, subs: ["squid"], packs: [[300, 549]] },
  { id: "squid", name: "Кальмар, тушка замороженная", cat: "seafood", unit: "g", tags: ["seafood", "animal"], al: ["shellfish"], life: 90, subs: ["shrimp"], packs: [[500, 429]] },
  // Овощи
  { id: "potato", name: "Картофель", cat: "vegetables", unit: "g", life: 30, packs: [["loose", 50, 49], [2500, 149]] },
  { id: "carrot", name: "Морковь", cat: "vegetables", unit: "g", life: 21, packs: [["loose", 50, 59]] },
  { id: "onion", name: "Лук репчатый", cat: "vegetables", unit: "g", life: 30, packs: [["loose", 50, 45]] },
  { id: "garlic", name: "Чеснок", cat: "vegetables", unit: "g", life: 30, packs: [[100, 79]] },
  { id: "tomato", name: "Помидоры", cat: "vegetables", unit: "g", life: 6, packs: [["loose", 50, 259]] },
  { id: "cucumber", name: "Огурцы", cat: "vegetables", unit: "g", life: 6, packs: [["loose", 50, 199]] },
  { id: "bell_pepper", name: "Перец болгарский", cat: "vegetables", unit: "g", life: 7, packs: [["loose", 50, 349]] },
  { id: "cabbage", name: "Капуста белокочанная", cat: "vegetables", unit: "g", life: 30, packs: [["loose", 100, 39]] },
  { id: "zucchini", name: "Кабачки", cat: "vegetables", unit: "g", life: 10, packs: [["loose", 50, 159]] },
  { id: "beet", name: "Свёкла", cat: "vegetables", unit: "g", life: 30, packs: [["loose", 50, 59]] },
  { id: "broccoli", name: "Брокколи замороженная", cat: "vegetables", unit: "g", life: 180, packs: [[400, 199]] },
  { id: "mushrooms", name: "Шампиньоны", cat: "vegetables", unit: "g", life: 5, packs: [[300, 169]] },
  { id: "greens", name: "Зелень (укроп, петрушка)", cat: "vegetables", unit: "g", life: 5, packs: [[50, 69]] },
  { id: "lettuce", name: "Салат листовой", cat: "vegetables", unit: "g", life: 5, packs: [[100, 119]] },
  { id: "green_peas", name: "Горошек зелёный консервированный", cat: "vegetables", unit: "g", life: 365, packs: [[400, 109]] },
  { id: "frozen_veg_mix", name: "Смесь овощная замороженная", cat: "vegetables", unit: "g", life: 180, packs: [[400, 159]] },
  // Фрукты
  { id: "apple", name: "Яблоки", cat: "fruits", unit: "g", life: 21, packs: [["loose", 50, 139]] },
  { id: "banana", name: "Бананы", cat: "fruits", unit: "g", life: 5, packs: [["loose", 50, 149]] },
  { id: "orange", name: "Апельсины", cat: "fruits", unit: "g", life: 14, packs: [["loose", 50, 169]] },
  { id: "lemon", name: "Лимоны", cat: "fruits", unit: "g", life: 14, packs: [["loose", 50, 219]] },
  { id: "frozen_berries", name: "Ягоды замороженные (ассорти)", cat: "fruits", unit: "g", life: 180, packs: [[300, 229]] },
  // Крупы
  { id: "buckwheat", name: "Гречка ядрица", cat: "grains", unit: "g", life: 365, subs: ["rice"], packs: [[900, 99]] },
  { id: "rice", name: "Рис круглозёрный", cat: "grains", unit: "g", life: 365, subs: ["buckwheat"], packs: [[900, 119]] },
  { id: "oats", name: "Хлопья овсяные", cat: "grains", unit: "g", tags: ["gluten"], al: ["gluten"], life: 300, subs: ["millet"], packs: [[400, 69]] },
  { id: "millet", name: "Пшено", cat: "grains", unit: "g", life: 300, packs: [[800, 79]] },
  { id: "bulgur", name: "Булгур", cat: "grains", unit: "g", tags: ["gluten"], al: ["gluten"], life: 365, subs: ["buckwheat", "rice"], packs: [[500, 129]] },
  { id: "lentils", name: "Чечевица красная", cat: "grains", unit: "g", life: 365, packs: [[450, 139]] },
  // Макароны
  { id: "pasta", name: "Макароны спагетти", cat: "pasta", unit: "g", tags: ["gluten"], al: ["gluten"], life: 365, subs: ["pasta_gf"], packs: [[450, 89]] },
  { id: "pasta_penne", name: "Макароны перья", cat: "pasta", unit: "g", tags: ["gluten"], al: ["gluten"], life: 365, subs: ["pasta_gf"], packs: [[450, 79]] },
  { id: "pasta_gf", name: "Макароны без глютена (кукурузно-рисовые)", cat: "pasta", unit: "g", life: 365, packs: [[300, 219]] },
  // Молочные
  { id: "milk", name: "Молоко 2,5%", cat: "dairy", unit: "ml", tags: ["lactose", "animal"], al: ["milk"], life: 7, subs: ["lactose_free_milk", "oat_milk"], packs: [[900, 89]] },
  { id: "lactose_free_milk", name: "Молоко безлактозное 1,5%", cat: "dairy", unit: "ml", tags: ["animal"], al: ["milk"], life: 10, subs: ["oat_milk"], packs: [[900, 139]] },
  { id: "oat_milk", name: "Напиток овсяный", cat: "dairy", unit: "ml", tags: ["gluten"], al: ["gluten"], life: 30, packs: [[1000, 189]] },
  { id: "kefir", name: "Кефир 2,5%", cat: "dairy", unit: "ml", tags: ["lactose", "animal"], al: ["milk"], life: 7, packs: [[900, 99]] },
  { id: "sour_cream", name: "Сметана 15%", cat: "dairy", unit: "g", tags: ["lactose", "animal"], al: ["milk"], life: 10, subs: ["yogurt"], packs: [[300, 109]] },
  { id: "cottage_cheese", name: "Творог 5%", cat: "dairy", unit: "g", tags: ["lactose", "animal"], al: ["milk"], life: 7, packs: [[300, 159]] },
  { id: "yogurt", name: "Йогурт натуральный", cat: "dairy", unit: "g", tags: ["lactose", "animal"], al: ["milk"], life: 10, subs: ["sour_cream"], packs: [[270, 89]] },
  { id: "butter", name: "Масло сливочное 82%", cat: "dairy", unit: "g", tags: ["lactose", "animal", "fatty"], al: ["milk"], life: 30, subs: ["ghee", "sunflower_oil"], packs: [[180, 229]] },
  { id: "ghee", name: "Масло топлёное (гхи)", cat: "dairy", unit: "g", tags: ["animal", "fatty"], al: ["milk"], life: 180, subs: ["butter", "sunflower_oil"], packs: [[250, 429]] },
  { id: "cream", name: "Сливки 10%", cat: "dairy", unit: "ml", tags: ["lactose", "animal", "fatty"], al: ["milk"], life: 10, packs: [[500, 199]] },
  // Сыры
  { id: "cheese", name: "Сыр полутвёрдый", cat: "cheese", unit: "g", tags: ["lactose", "animal", "fatty"], al: ["milk"], life: 30, subs: ["mozzarella", "parmesan"], packs: [[200, 239]] },
  { id: "mozzarella", name: "Сыр моцарелла", cat: "cheese", unit: "g", tags: ["lactose", "animal"], al: ["milk"], life: 14, subs: ["cheese"], packs: [[125, 149]] },
  { id: "parmesan", name: "Сыр твёрдый (пармезан)", cat: "cheese", unit: "g", tags: ["lactose", "animal", "fatty"], al: ["milk"], life: 90, subs: ["cheese"], packs: [[150, 349]] },
  { id: "brie", name: "Сыр бри (к вину)", cat: "cheese", unit: "g", tags: ["lactose", "animal", "fatty"], al: ["milk"], life: 21, subs: ["camembert"], packs: [[125, 319]] },
  { id: "camembert", name: "Сыр камамбер (к вину)", cat: "cheese", unit: "g", tags: ["lactose", "animal", "fatty"], al: ["milk"], life: 21, subs: ["brie"], packs: [[125, 299]] },
  { id: "blue_cheese", name: "Сыр дор блю (с плесенью)", cat: "cheese", unit: "g", tags: ["lactose", "animal", "fatty"], al: ["milk"], life: 30, packs: [[100, 289]] },
  { id: "feta", name: "Сыр брынза", cat: "cheese", unit: "g", tags: ["lactose", "animal"], al: ["milk"], life: 20, packs: [[250, 219]] },
  // Яйца
  { id: "eggs", name: "Яйца куриные С1", cat: "eggs", unit: "pcs", tags: ["animal"], al: ["eggs"], life: 25, packs: [[10, 119]] },
  // Хлеб
  { id: "bread", name: "Хлеб пшеничный нарезной", cat: "bread", unit: "g", tags: ["gluten"], al: ["gluten"], life: 4, subs: ["bread_gf"], packs: [[400, 59]] },
  { id: "rye_bread", name: "Хлеб ржаной", cat: "bread", unit: "g", tags: ["gluten"], al: ["gluten"], life: 4, subs: ["bread_gf"], packs: [[400, 69]] },
  { id: "lavash", name: "Лаваш тонкий", cat: "bread", unit: "g", tags: ["gluten"], al: ["gluten"], life: 7, packs: [[200, 69]] },
  { id: "bread_gf", name: "Хлеб без глютена", cat: "bread", unit: "g", life: 7, packs: [[300, 239]] },
  // Орехи
  { id: "walnuts", name: "Грецкие орехи", cat: "nuts", unit: "g", tags: ["fatty"], al: ["nuts"], life: 120, packs: [[150, 219]] },
  { id: "peanuts", name: "Арахис жареный", cat: "nuts", unit: "g", tags: ["fatty"], al: ["peanuts"], life: 120, subs: ["walnuts"], packs: [[150, 99]] },
  // Прочее
  { id: "sunflower_oil", name: "Масло подсолнечное", cat: "other", unit: "ml", tags: ["fatty"], life: 365, packs: [[870, 139]] },
  { id: "olive_oil", name: "Масло оливковое", cat: "other", unit: "ml", tags: ["fatty"], life: 365, subs: ["sunflower_oil"], packs: [[500, 649]] },
  { id: "sugar", name: "Сахар", cat: "other", unit: "g", tags: ["sugar"], life: 720, packs: [[1000, 89]] },
  { id: "honey", name: "Мёд", cat: "other", unit: "g", tags: ["sugar"], life: 720, packs: [[250, 259]] },
  { id: "flour", name: "Мука пшеничная", cat: "other", unit: "g", tags: ["gluten"], al: ["gluten"], life: 365, packs: [[1000, 79]] },
  { id: "tomato_paste", name: "Томатная паста", cat: "other", unit: "g", life: 14, packs: [[270, 109]] },
  { id: "soy_sauce", name: "Соевый соус", cat: "other", unit: "ml", tags: ["gluten"], al: ["soy", "gluten"], life: 365, packs: [[150, 99]] },
  { id: "beans", name: "Фасоль красная консервированная", cat: "other", unit: "g", life: 365, packs: [[400, 119]] },
  { id: "tofu", name: "Тофу", cat: "other", unit: "g", al: ["soy"], life: 20, packs: [[300, 209]] },
  // ───── Правильное питание: дополнительные продукты ─────
  { id: "cod", name: "Треска, филе замороженное", cat: "fish", unit: "g", tags: ["fish", "animal"], al: ["fish"], life: 90, subs: ["pollock", "hake"], packs: [[400, 349]] },
  { id: "pink_salmon", name: "Горбуша, филе", cat: "fish", unit: "g", tags: ["fish", "animal"], al: ["fish"], life: 90, subs: ["salmon", "cod"], packs: [[400, 399]] },
  { id: "spinach", name: "Шпинат свежий", cat: "vegetables", unit: "g", life: 5, packs: [[150, 119]] },
  { id: "cauliflower", name: "Цветная капуста", cat: "vegetables", unit: "g", life: 10, packs: [["loose", 100, 169]] },
  { id: "eggplant", name: "Баклажаны", cat: "vegetables", unit: "g", life: 10, packs: [["loose", 50, 199]] },
  { id: "pumpkin", name: "Тыква", cat: "vegetables", unit: "g", life: 30, packs: [["loose", 100, 89]] },
  { id: "sweet_potato", name: "Батат", cat: "vegetables", unit: "g", life: 14, subs: ["potato"], packs: [["loose", 50, 229]] },
  { id: "avocado", name: "Авокадо", cat: "vegetables", unit: "g", tags: ["fatty"], life: 5, packs: [["loose", 100, 499]] },
  { id: "green_beans", name: "Фасоль стручковая замороженная", cat: "vegetables", unit: "g", life: 180, subs: ["broccoli"], packs: [[400, 179]] },
  { id: "corn", name: "Кукуруза консервированная", cat: "vegetables", unit: "g", life: 365, packs: [[340, 99]] },
  { id: "radish", name: "Редис", cat: "vegetables", unit: "g", life: 7, packs: [["loose", 50, 249]] },
  { id: "celery_stalk", name: "Сельдерей стеблевой", cat: "vegetables", unit: "g", al: ["celery"], life: 10, packs: [["loose", 50, 299]] },
  { id: "ginger", name: "Имбирь корень", cat: "vegetables", unit: "g", life: 21, packs: [["loose", 10, 599]] },
  { id: "tomato_canned", name: "Томаты в собственном соку", cat: "vegetables", unit: "g", life: 365, subs: ["tomato"], packs: [[400, 139]] },
  { id: "olives", name: "Оливки без косточек", cat: "vegetables", unit: "g", tags: ["fatty"], life: 365, packs: [[280, 159]] },
  { id: "kiwi", name: "Киви", cat: "fruits", unit: "g", life: 10, packs: [["loose", 50, 249]] },
  { id: "pear", name: "Груши", cat: "fruits", unit: "g", life: 14, subs: ["apple"], packs: [["loose", 50, 189]] },
  { id: "prunes", name: "Чернослив", cat: "fruits", unit: "g", life: 365, packs: [[200, 169]] },
  { id: "dried_apricots", name: "Курага", cat: "fruits", unit: "g", life: 365, packs: [[200, 179]] },
  { id: "raisins", name: "Изюм", cat: "fruits", unit: "g", life: 365, packs: [[200, 129]] },
  { id: "quinoa", name: "Киноа", cat: "grains", unit: "g", life: 365, subs: ["buckwheat", "bulgur"], packs: [[400, 359]] },
  { id: "brown_rice", name: "Рис бурый", cat: "grains", unit: "g", life: 365, subs: ["rice", "buckwheat"], packs: [[800, 219]] },
  { id: "barley", name: "Крупа перловая", cat: "grains", unit: "g", tags: ["gluten"], al: ["gluten"], life: 365, subs: ["buckwheat"], packs: [[800, 69]] },
  { id: "chickpeas", name: "Нут консервированный", cat: "grains", unit: "g", life: 365, subs: ["beans", "lentils"], packs: [[400, 129]] },
  { id: "whole_wheat_pasta", name: "Макароны цельнозерновые", cat: "pasta", unit: "g", tags: ["gluten"], al: ["gluten"], life: 365, subs: ["pasta_gf"], packs: [[400, 159]] },
  { id: "whole_grain_bread", name: "Хлеб цельнозерновой", cat: "bread", unit: "g", tags: ["gluten"], al: ["gluten"], life: 5, subs: ["bread_gf"], packs: [[300, 119]] },
  { id: "ryazhenka", name: "Ряженка 2,5%", cat: "dairy", unit: "ml", tags: ["lactose", "animal"], al: ["milk"], life: 7, subs: ["kefir"], packs: [[450, 79]] },
  { id: "oat_bran", name: "Отруби овсяные", cat: "grains", unit: "g", tags: ["gluten"], al: ["gluten"], life: 365, packs: [[200, 89]] },
  { id: "greek_yogurt", name: "Йогурт греческий 2%", cat: "dairy", unit: "g", tags: ["lactose", "animal"], al: ["milk"], life: 14, subs: ["yogurt"], packs: [[250, 129]] },
  { id: "low_fat_cottage", name: "Творог 0–2%", cat: "dairy", unit: "g", tags: ["lactose", "animal"], al: ["milk"], life: 7, subs: ["cottage_cheese"], packs: [[300, 149]] },
  { id: "almonds", name: "Миндаль", cat: "nuts", unit: "g", tags: ["fatty"], al: ["nuts"], life: 180, subs: ["walnuts"], packs: [[150, 279]] },
  { id: "chia", name: "Семена чиа", cat: "nuts", unit: "g", life: 365, packs: [[200, 299]] },
  { id: "flax_seeds", name: "Семена льна", cat: "nuts", unit: "g", life: 365, packs: [[200, 109]] },
  { id: "sunflower_seeds", name: "Семечки подсолнечника очищенные", cat: "nuts", unit: "g", tags: ["fatty"], life: 180, packs: [[150, 99]] },
  { id: "pumpkin_seeds", name: "Семечки тыквенные", cat: "nuts", unit: "g", tags: ["fatty"], life: 180, packs: [[150, 169]] },
  { id: "peanut_butter", name: "Арахисовая паста без сахара", cat: "nuts", unit: "g", tags: ["fatty"], al: ["peanuts"], life: 180, packs: [[300, 259]] },
  { id: "whole_wheat_flour", name: "Мука цельнозерновая", cat: "other", unit: "g", tags: ["gluten"], al: ["gluten"], life: 365, subs: ["flour"], packs: [[1000, 99]] },
  // Для блюд мировой кухни
  { id: "rice_noodles", name: "Лапша рисовая", cat: "pasta", unit: "g", life: 365, subs: ["pasta"], packs: [[200, 119]] },
  { id: "coconut_milk", name: "Кокосовое молоко", cat: "other", unit: "ml", tags: ["fatty"], life: 365, packs: [[400, 169]] },
  { id: "tortilla", name: "Тортильи пшеничные", cat: "bread", unit: "g", tags: ["gluten"], al: ["gluten"], life: 30, subs: ["lavash"], packs: [[240, 129]] },
  { id: "sesame", name: "Кунжут", cat: "nuts", unit: "g", tags: ["fatty"], al: ["sesame"], life: 365, packs: [[100, 99]] },
  { id: "curry_paste", name: "Паста карри тайская", cat: "other", unit: "g", tags: ["seafood", "animal"], al: ["fish", "shellfish"], life: 365, subs: ["curry_spice"], packs: [[50, 149]] },
  { id: "curry_spice", name: "Приправа карри молотая", cat: "other", unit: "g", life: 365, packs: [[20, 59]] },
  { id: "couscous", name: "Кускус", cat: "grains", unit: "g", tags: ["gluten"], al: ["gluten"], life: 365, subs: ["bulgur", "rice"], packs: [[450, 119]] },
  { id: "chili_pepper", name: "Перец чили", cat: "vegetables", unit: "g", life: 14, packs: [["loose", 10, 899]] },
  { id: "nori", name: "Нори (листы для суши)", cat: "other", unit: "g", life: 365, packs: [[20, 129]] },
  // Для домашних и русских блюд
  { id: "semolina", name: "Крупа манная", cat: "grains", unit: "g", tags: ["gluten"], al: ["gluten"], life: 365, packs: [[700, 69]] },
  { id: "split_peas", name: "Горох колотый", cat: "grains", unit: "g", life: 365, packs: [[800, 99]] },
  { id: "sauerkraut", name: "Капуста квашеная", cat: "vegetables", unit: "g", life: 30, packs: [[500, 89]] },
  { id: "pickles", name: "Огурцы солёные", cat: "vegetables", unit: "g", life: 365, packs: [[670, 149]] },
  { id: "cocoa", name: "Какао-порошок", cat: "other", unit: "g", life: 365, packs: [[100, 159]] },
  { id: "cream_cheese", name: "Сыр творожный", cat: "dairy", unit: "g", tags: ["lactose", "animal", "fatty"], al: ["milk"], life: 21, packs: [[140, 149]] },
  { id: "pelmeni", name: "Пельмени замороженные", cat: "meat", unit: "g", tags: ["meat", "animal", "fatty"], al: ["gluten", "eggs"], life: 180, packs: [[800, 329]] },
  { id: "buckwheat_flour", name: "Мука гречневая", cat: "other", unit: "g", life: 365, subs: ["flour"], packs: [[500, 119]] },
];

export const PRODUCTS: Product[] = D.map((d) => ({
  id: d.id,
  name: d.name,
  category: d.cat,
  unit: d.unit,
  tags: d.tags ?? [],
  allergens: d.al ?? [],
  shelfLifeDays: d.life,
  substitutes: d.subs,
}));

function packLabel(size: number, unit: Unit): string {
  if (unit === "pcs") return `${size} шт.`;
  if (size >= 1000) return `${(size / 1000).toLocaleString("ru-RU")} ${unit === "g" ? "кг" : "л"}`;
  return `${size} ${unit === "g" ? "г" : "мл"}`;
}

/** Упаковки и базовые цены (до коэффициентов магазинов). */
export const PACKAGES: (PackageOption & { basePrice: number })[] = D.flatMap((d) =>
  d.packs.map((p, i) => {
    const id = `${d.id}_${i}`;
    if (p[0] === "loose") {
      return { id, productId: d.id, size: p[1], label: "на развес", loose: true, basePrice: p[2] };
    }
    return { id, productId: d.id, size: p[0], label: packLabel(p[0], d.unit), basePrice: p[1] };
  }),
);
