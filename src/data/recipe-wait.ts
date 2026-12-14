/**
 * Пассивное ожидание у рецептов, минут: замачивание крупы, ночь в холодильнике, настаивание, охлаждение.
 * В Recipe.timeMin оно не входит — показывается отдельно («10 мин + ночь»),
 * а в ограничение «время на блюдо» и фильтр «Быстрые» идёт вместе с ним.
 */
export const RECIPE_WAIT_MIN: Record<string, number> = {
  // ночь в холодильнике (6+ часов)
  overnight_oats: 360,
  hm_oats_overnight_apple: 360,
  hm_oat_cocoa_jar: 360,
  dy_chia_oat_milk_orange: 360,
  // чиа-пудинги
  chia_kiwi_pudding: 15,
  w_chia_banana_pudding: 120,
  wd_coconut_chia: 240,
  // замачивание перловки и гороха
  barley_chicken_soup: 60,
  w_barley_veg_pilaf: 60,
  hm_barley_raisins: 120,
  hm_pea_soup_ham: 120,
  dy_beef_barley_soup: 60,
  dy_mushroom_barley_soup: 60,
  dy_beef_patties_barley: 60,
  dy_thighs_barley_mushrooms: 60,
  dy_barley_pumpkin_risotto: 60,
  // настаивание и охлаждение
  borscht: 15,
  hm_herring_under_fur_light: 60,
  dy_gazpacho: 30,
  wd_pkhali: 30,
};
