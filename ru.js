"use strict";
// Sayt tili. LANG: qurilmada tanlangani; botdagi til (# qismidagi l) o'zgargan bo'lsa, o'sha ustun. RU: o'zbekcha matn -> ruscha ({} o'rniga qiymat tushadi).
const LANG = (() => {
  const bot = (/[#&]l=(uz|ru)/.exec(location.hash) || [])[1];
  if (bot && bot !== localStorage.getItem("azstore_lang_bot")) { localStorage.setItem("azstore_lang_bot", bot); localStorage.setItem("azstore_lang", bot); }
  return localStorage.getItem("azstore_lang") === "ru" ? "ru" : "uz";
})();
const plural = (n, one, few, many) => n + " " + (n % 10 === 1 && n % 100 !== 11 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? few : many);
const RU = {
  // narx va qoldiq
  "so'm": "сум", "🔜 Tez kunda": "🔜 Скоро", "Narxlar tez kunda chiqadi": "Цены скоро появятся", "💬 So'rov": "💬 По запросу", "Narxini so'rang": "Уточните цену", "🕐 Buyurtma asosida": "🕐 Под заказ",
  "Narxi kelganda chiqadi": "Цена появится при поступлении", "❌ Tugagan": "❌ Нет в наличии", "⚡ {} dona qoldi": "⚡ Осталось {} шт.",
  "Asosiy narx: so'm. Almashtirish": "Основная цена: сум. Переключить", "Asosiy narx: raqam. Almashtirish": "Основная цена: число. Переключить",
  "{} tejaysiz": "Экономия {}", "🎄 Yangi yil narxi": "🎄 Новогодняя цена", "Yangi yil narxlari": "Новогодние цены", "{} o'rniga boshqasini tanlang": "Выберите замену для {}", "{} o'rniga: brendni tanlang": "Замена для {}: выберите бренд", "✅ Shuni tanlash": "✅ Выбрать этот", "🏷 Boshqa brend": "🏷 Другой бренд", "Narxlar tushdi": "Цены снижены", "{} gacha": "до {}",
  // ro'yxatlar
  "Chegirmalar": "Скидки", "Omborda bor": "В наличии", "Sevimlilar": "Избранное", "Ko'rilganlar": "История", "Hamma modellar": "Все модели", "Qidiruv": "Поиск",
  "Hozir chegirma yo'q. Yangilari AZSTORE kanalida e'lon qilinadi": "Сейчас скидок нет. О новых сообщим в канале AZSTORE", "Hozir omborda tovar yo'q": "Сейчас товаров в наличии нет",
  "Hali sevimli tovar yo'q. Tovarni ochib, yuqoridagi yurakchani bosing": "Пока нет избранных товаров. Откройте товар и нажмите на сердечко вверху", "Hali tovar ochmadingiz": "Вы ещё не открывали товары",
  "Bu bo'limda hozir chegirma yo'q": "В этом разделе сейчас нет скидок", "Hech narsa topilmadi": "Ничего не найдено",
  "{} ta model": (n) => plural(n, "модель", "модели", "моделей"), "{} ta brend": (n) => plural(n, "бренд", "бренда", "брендов"), "{} ta tovar · −{}% gacha": (n, p) => plural(n, "товар", "товара", "товаров") + " · до −" + p + "%",
  "{} xil rang": (n) => plural(n, "цвет", "цвета", "цветов"), "Rangi: {}": "Цвет: {}",
  "Bosh sahifa": "Главная", "🏠 Bosh sahifa": "🏠 Главная", "🔥 Chegirmalar": "🔥 Скидки", "Hammasi": "Все", "Barcha brendlar": "Все бренды", "Lyuks kopiya": "Люкс-копия",
  // savat
  "🔔 Kelganda xabar ber": "🔔 Сообщить о поступлении", "Savatda maksimum": "В корзине максимум", "🛒 Savatga": "🛒 В корзину", "Sevimlilarga qo'shildi": "Добавлено в избранное", "Sevimlilardan olindi": "Убрано из избранного",
  "Bitta buyurtmada ko'pi bilan {} xil tovar": "В одном заказе не больше {} разных товаров", "Savatga qo'shildi ✅": "Добавлено в корзину ✅",
  "{} tur": (n) => plural(n, "товар", "товара", "товаров"), "{} dona": "{} шт.", " + so'rov": " + по запросу", "narxi so'rov bo'yicha": "цена по запросу", "Kamaytirish": "Уменьшить", "Ko'paytirish": "Увеличить", "O'chirish": "Удалить",
  "Ko'pi bilan {} dona": "Не больше {} шт.", "Ro'yxat ▴": "Список ▴", "Yig'ish ▾": "Свернуть ▾", "Savat bo'sh": "Корзина пуста", "Jami: {}": "Итого: {}", "Taxminiy qism: {}": "Ориентировочная часть: {}",
  "Narxi so'rov bo'yicha: {} ta tovar": (n) => "Цена по запросу: " + plural(n, "товар", "товара", "товаров"), "Yetkazib berish narxi avtomatik hisoblanadi.": "Стоимость доставки рассчитывается автоматически.",
  "Buyurtma Telegram'da qabul qilinadi. Tugma @azstore_uz_bot ni ochadi, u yerda \"🛍 Do'konni ochish\" ni bosing.": "Заказ оформляется в Telegram. Кнопка откроет @azstore_uz_bot, там нажмите «🛍 Открыть магазин».",
  // buyurtma shakli
  "Do'kondan olib ketasiz, yetkazib berish haqi yo'q.": "Самовывоз из магазина, доставка не оплачивается.",
  "Yetkazib berish 30 000 so'mdan. Aniq narxi avtomatik hisoblanadi va Telegram'ga xabar bo'lib keladi.": "Доставка от 30 000 сум. Точная стоимость рассчитывается автоматически и придёт сообщением в Telegram.",
  "Yetkazib berish 30 000 so'mdan. Aniq narxi avtomatik hisoblanadi va Telegram'ga xabar bo'lib keladi, uy ichigacha olib kirish alohida qo'shiladi.": "Доставка от 30 000 сум. Точная стоимость рассчитывается автоматически и придёт сообщением в Telegram, занос в дом добавляется отдельно.",
  "✅ Joylashuv olindi": "✅ Геолокация получена", "📍 Turgan joyimni yuborish": "📍 Отправить моё местоположение", "Joylashuvni olib bo'lmadi. Manzilni yozing": "Не удалось определить местоположение. Напишите адрес", "⏳ Aniqlanmoqda…": "⏳ Определяем…",
  "Ismingizni yozing": "Напишите ваше имя", "Raqamni to'liq yozing: 90 123 45 67": "Введите номер полностью: 90 123 45 67", "Manzilni yozing yoki joylashuvni yuboring": "Напишите адрес или отправьте местоположение", "Qavatni yozing": "Укажите этаж",
  "Botdagi \"🛍 Do'konni ochish\" tugmasidan oching": "Откройте через кнопку «🛍 Открыть магазин» в боте", "Savat juda katta: bir nechta tovarni olib tashlang": "Корзина слишком большая: уберите несколько товаров",
  "Narxi tasdiqlanmoqda": "Цена уточняется", "✏️ O'zgartirish": "✏️ Изменить", "Hali buyurtma bermagansiz": "Вы ещё ничего не заказывали",
  "Buyurtmalaringiz Telegram botdagi \"🛍 Do'konni ochish\" orqali ko'rinadi": "Ваши заказы видны через кнопку «🛍 Открыть магазин» в Telegram-боте",
  "Yana": "Ещё", "Buyurtmalarim": "Мои заказы", "AZSTORE kanali va aloqa": "Канал AZSTORE и контакты", "Xayrli tun": "Доброй ночи", "Xayrli tong": "Доброе утро", "Xayrli kun": "Добрый день", "Xayrli kech": "Добрый вечер",
  "Katalogni yuklab bo'lmadi": "Не удалось загрузить каталог", "Katalogni ko'rsatishda xato": "Ошибка при показе каталога", "Keyinroq qayta oching.": "Откройте позже ещё раз.",
  // buyurtma holati (botdan)
  "🚚 Yetkazildi": "🚚 Доставлен", "⏳ narx tasdiqlanmoqda": "⏳ цена уточняется", "🆕 Yangi": "🆕 Новый", "✅ Qabul qilindi": "✅ Принят", "❌ Bekor qilindi": "❌ Отменён", "📞 Qo'ng'iroq qilindi": "📞 Вам позвонили",
  "🏬 Olib ketasiz": "🏬 Самовывоз", "🚚 Dostavka narxini menejer aytadi.": "🚚 Стоимость доставки сообщит менеджер.",
  // index.html
  "AZSTORE — maishiy texnika do'koni": "AZSTORE — магазин бытовой техники", "Bo'limlar menyusi": "Меню разделов", "Ortga": "Назад", "Qo'shimcha": "Дополнительно", "🔍 Kod yoki nom": "🔍 Код или название", "Bo'limlar qatori": "Разделы", "Brend": "Бренд",
  "Saralash": "Сортировка", "Arzondan qimmatga": "Сначала дешёвые", "Qimmatdan arzonga": "Сначала дорогие", "Mavjudlari avval": "Сначала в наличии", "🔥 Chegirma": "🔥 Скидка", "Uyingiz uchun maishiy texnika": "Бытовая техника для вашего дома",
  "Chegirmadagi tovarlar": "Товары со скидкой", "Chegirma": "Скидка", "Brendlar": "Бренды", "Bo'limlar": "Разделы", "Buyurtma qanday beriladi": "Как оформить заказ", "Tanlang": "Выберите", "Tovarni savatga qo'shing.": "Добавьте товар в корзину.",
  "Rasmiylashtiring": "Оформите", "Telegram botimizda \"🛍 Do'konni ochish\" ni bosib, ism, telefon va manzilni yozasiz.": "В нашем Telegram-боте нажмите «🛍 Открыть магазин» и напишите имя, телефон и адрес.", "Qabul qiling": "Получите",
  "Yetkazib berish narxi avtomatik hisoblanadi, operator buyurtmani tasdiqlaydi.": "Стоимость доставки рассчитывается автоматически, оператор подтверждает заказ.", "Telegram botni ochish": "Открыть Telegram-бот", "Telegram kanalini ochish": "Открыть Telegram-канал",
  "Instagramni ochish": "Открыть Instagram", "YouTube kanalini ochish": "Открыть YouTube-канал", "Yopish": "Закрыть", "Rasm": "Фото", "Rasmni kattalashtirish": "Увеличить фото", "Oldingi rasm": "Предыдущее фото", "Keyingi rasm": "Следующее фото", "‹ Ortga": "‹ Назад", "Qaysi brendni tanlaysiz?": "Какой бренд выбираете?", "Ulashish": "Поделиться", "Sevimlilarga": "В избранное",
  "Rangni tanlang": "Выберите цвет", "📋 Xarakteristika": "📋 Характеристики", "🛒 Savat": "🛒 Корзина", "Savat": "Корзина", "Buyurtmani rasmiylashtirish": "Оформить заказ", "Buyurtma berish": "Оформить заказ", "Ismingiz": "Ваше имя",
  "Telefon raqamingiz": "Ваш телефон", "Qanday olasiz?": "Как получите?", "🚪 Eshik oldigacha yetkazing": "🚪 Доставка до двери", "🏡 Hovli uy, ichigacha olib kiring": "🏡 Частный дом, занести внутрь", "🏢 Ko'p qavatli uy, ichigacha olib kiring": "🏢 Многоэтажный дом, занести в квартиру",
  "🏬 O'zim olib ketaman": "🏬 Самовывоз", "Nechanchi qavat": "Какой этаж", "Manzil: tuman, ko'cha, uy": "Адрес: район, улица, дом", "Hozir uyda bo'lsangiz bosing: yetkazib berish narxi darhol hisoblanadi.": "Нажмите, если вы сейчас дома: стоимость доставки рассчитается сразу.",
  "Izoh (ixtiyoriy)": "Комментарий (необязательно)", "Masalan: kechqurun 18:00 dan keyin": "Например: вечером после 18:00", "📦 Buyurtmalarim": "📦 Мои заказы", "Til: o'zbekcha. Переключить на русский": "Язык: русский. O'zbekchaga o'tish",
  // bo'limlar
  "☕ Kofemashinalar": "☕ Кофемашины", "✨ Boshqalar": "✨ Другое", "❄️ Konditsionerlar": "❄️ Кондиционеры", "🧩 Multi split va VRF bloklari": "🧩 Блоки мульти-сплит и VRF", "🌡 Isitkich va ventilyatorlar": "🌡 Обогреватели и вентиляторы", "🌬 Havo tozalagichlar": "🌬 Очистители воздуха", "🍳 Gaz plitalar": "🍳 Газовые плиты",
  "🍳 Varochnaya panellar": "🍳 Варочные панели", "🍽 Idish yuvish mashinalari": "🍽 Посудомоечные машины", "👕 Dazmollar": "👕 Утюги", "💧 Kullerlar": "💧 Кулеры", "💨 Vityajkalar": "💨 Вытяжки", "📱 Smartfonlar": "📱 Смартфоны", "📲 Planshetlar": "📲 Планшеты",
  "📹 Video kuzatuv": "📹 Видеонаблюдение", "Nima kerak?": "Что вас интересует?", "Kameralar": "Камеры", "NVR registratorlar": "Регистраторы NVR", "Kommutatorlar (PoE)": "Коммутаторы (PoE)", "Domofonlar": "Домофоны", "Kirish nazorati": "Контроль доступа", "Aylanuvchi PTZ kameralar": "Поворотные PTZ-камеры", "Qattiq disklar": "Жёсткие диски", "Ovoz uskunalari": "Звуковое оборудование", "Loyiha uskunalari": "Проектное оборудование", "Qulflar, shkaflar va aksessuarlar": "Замки, шкафы и аксессуары",
  "HiLook IP kameralar": "HiLook IP-камеры", "HiLook Turbo HD kameralar": "HiLook камеры Turbo HD", "HiLook NVR registratorlar": "HiLook регистраторы NVR", "HiLook DVR registratorlar": "HiLook регистраторы DVR", "HiLook PTZ kameralar": "HiLook PTZ-камеры", "HiLook domofonlar": "HiLook домофоны", "HiLook kommutatorlar": "HiLook коммутаторы", "📺 Televizorlar": "📺 Телевизоры", "🔔 Domofonlar": "🔔 Домофоны", "🔥 Duxovkalar": "🔥 Духовки", "🔥 Mikroto'lqinli pechlar": "🔥 Микроволновые печи", "🖥 Monitorlar": "🖥 Мониторы", "🚿 Suv isitgichlar": "🚿 Водонагреватели",
  "🥤 Kichik oshxona texnikasi": "🥤 Мелкая кухонная техника", "🧊 Muzlatgich kameralar": "🧊 Морозильники", "🧊 Muzlatkichlar": "🧊 Холодильники", "🧹 Changyutgichlar": "🧹 Пылесосы", "🫧 Kir yuvish mashinalari": "🫧 Стиральные машины", "🫧 Quritgichlar": "🫧 Сушильные машины",
  "📤 Do'stlarga yuborish": "📤 Отправить друзьям", "📤 Yuborish": "📤 Поделиться", "📤 Do'stga yuborish": "📤 Отправить другу", "Do'konni do'stlarga yuborish": "Отправить магазин друзьям", "taxminiy narx": "ориентировочная цена",
  "AZSTORE: maishiy texnika do'koni. Katalog, narxlar va buyurtma Telegramda.": "AZSTORE: магазин бытовой техники. Каталог, цены и заказ в Telegram.",
  // ranglar
  "qora": "чёрный", "ko'k": "синий", "to'q sariq": "оранжевый", "kulrang": "серый", "binafsha": "фиолетовый", "yashil": "зелёный", "oq": "белый", "kumushrang": "серебристый", "tillarang": "золотистый", "qizil": "красный", "titan": "титан",
  "kulrang-yashil": "серо-зелёный", "to'q ko'k": "тёмно-синий", "lavanda": "лавандовый", "nafarmon": "сиреневый", "to'q nafarmon": "тёмно-сиреневый", "grafit": "графит", "Black": "чёрный", "White": "белый",
};
if (LANG === "ru") {
  document.documentElement.lang = "ru";
  document.title = RU[document.title] || document.title;
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = walk.nextNode());) { const s = n.nodeValue.trim(); if (RU[s]) n.nodeValue = n.nodeValue.replace(s, () => RU[s]); }
  for (const a of ["aria-label", "placeholder"]) document.querySelectorAll("[" + a + "]").forEach((e) => { const s = RU[e.getAttribute(a)]; if (s) e.setAttribute(a, s); });
}
