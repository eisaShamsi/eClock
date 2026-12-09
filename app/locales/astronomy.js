function messages([title, sunrise, sunset, noLocation, unavailable, location, locationRequired, locationNote, settingLabel], [
  newMoon, waxingCrescent, firstQuarter, waxingGibbous, full, waningGibbous, lastQuarter, waningCrescent,
]) {
  return { title, sunrise, sunset, noLocation, unavailable, location, locationRequired, locationNote, settingLabel, phases: {
    new: newMoon, waxingCrescent, firstQuarter, waxingGibbous, full, waningGibbous, lastQuarter, waningCrescent,
  } };
}

const catalogs = {
  "ar-AE": messages([
    "القمر والشمس", "الشروق", "الغروب",
    "اختر مدينة أو استخدم موقع الجهاز لعرض الشروق والغروب.", "غير متاح",
    "الموقع", "حدّد الموقع",
    "اختر مدينة أو استخدم موقع الجهاز لحساب الشروق والغروب ومواقيت الصلاة على هذا الجهاز.",
    "عرض القمر والشمس",
  ], [
    "المحاق", "الهلال المتزايد", "التربيع الأول", "الأحدب المتزايد",
    "البدر", "الأحدب المتناقص", "التربيع الأخير", "الهلال المتناقص",
  ]),
  "en-US": messages([
    "Moon and sun", "Sunrise", "Sunset",
    "Choose a city or use your device location to show sunrise and sunset.", "Unavailable",
    "Location", "Set a location",
    "Choose a city or use device location to calculate sunrise, sunset, and prayer times on this device.",
    "Show moon and sun",
  ], [
    "New moon", "Waxing crescent", "First quarter", "Waxing gibbous",
    "Full moon", "Waning gibbous", "Last quarter", "Waning crescent",
  ]),
  "es-ES": messages([
    "Luna y sol", "Salida del sol", "Puesta del sol",
    "Elige una ciudad o usa la ubicación del dispositivo para ver la salida y la puesta del sol.", "No disponible",
    "Ubicación", "Configura una ubicación",
    "Elige una ciudad o usa la ubicación del dispositivo para calcular en este dispositivo la salida y la puesta del sol y los horarios de oración.",
    "Mostrar la Luna y el Sol",
  ], [
    "Luna nueva", "Luna creciente", "Cuarto creciente", "Luna gibosa creciente",
    "Luna llena", "Luna gibosa menguante", "Cuarto menguante", "Luna menguante",
  ]),
  "fr-FR": messages([
    "Lune et soleil", "Lever du soleil", "Coucher du soleil",
    "Choisissez une ville ou utilisez la position de l’appareil pour afficher le lever et le coucher du soleil.", "Indisponible",
    "Position", "Définissez une position",
    "Choisissez une ville ou utilisez la position de l’appareil pour calculer le lever et le coucher du soleil et les heures de prière sur cet appareil.",
    "Afficher la Lune et le Soleil",
  ], [
    "Nouvelle lune", "Premier croissant", "Premier quartier", "Lune gibbeuse croissante",
    "Pleine lune", "Lune gibbeuse décroissante", "Dernier quartier", "Dernier croissant",
  ]),
  "ru-RU": messages([
    "Луна и Солнце", "Восход", "Закат",
    "Выберите город или используйте местоположение устройства, чтобы увидеть время восхода и заката.", "Недоступно",
    "Местоположение", "Укажите местоположение",
    "Выберите город или используйте местоположение устройства, чтобы рассчитать на нём время восхода, заката и молитв.",
    "Показывать Луну и Солнце",
  ], [
    "Новолуние", "Растущий серп", "Первая четверть", "Растущая выпуклая Луна",
    "Полнолуние", "Убывающая выпуклая Луна", "Последняя четверть", "Убывающий серп",
  ]),
  "zh-CN": messages([
    "月亮与太阳", "日出", "日落", "选择城市或使用设备位置以显示日出和日落时间。", "暂无",
    "位置", "设置位置",
    "选择城市或使用设备位置，在此设备上计算日出、日落和礼拜时间。",
    "显示月亮与太阳",
  ], [
    "新月", "娥眉月", "上弦月", "盈凸月", "满月", "亏凸月", "下弦月", "残月",
  ]),
  "am-ET": messages([
    "ጨረቃና ፀሐይ", "ፀሐይ መውጫ", "ፀሐይ መጥለቂያ",
    "የፀሐይ መውጫና መጥለቂያ ሰዓት ለማየት ከተማ ይምረጡ ወይም የመሣሪያውን መገኛ ይጠቀሙ።", "አይገኝም",
    "መገኛ", "መገኛ ያዘጋጁ",
    "በዚህ መሣሪያ ላይ የፀሐይ መውጫ፣ መጥለቂያ እና የጸሎት ሰዓቶችን ለማስላት ከተማ ይምረጡ ወይም የመሣሪያውን መገኛ ይጠቀሙ።",
    "ጨረቃና ፀሐይ አሳይ",
  ], [
    "አዲስ ጨረቃ", "እየሞላች ያለች ቀጭን ጨረቃ", "የመጀመሪያ ሩብ", "ከግማሽ በላይ የሞላች ጨረቃ እየጨመረች",
    "ሙሉ ጨረቃ", "ከግማሽ በላይ የሞላች ጨረቃ እየቀነሰች", "የመጨረሻ ሩብ", "እየቀነሰች ያለች ቀጭን ጨረቃ",
  ]),
  "az-AZ": messages([
    "Ay və Günəş", "Günəşin doğması", "Günəşin batması",
    "Günəşin doğma və batma vaxtını görmək üçün şəhər seçin və ya cihazın məkanından istifadə edin.", "Əlçatan deyil",
    "Məkan", "Məkan təyin edin",
    "Günəşin doğma və batma vaxtlarını və namaz vaxtlarını bu cihazda hesablamaq üçün şəhər seçin və ya cihazın məkanından istifadə edin.",
    "Ayı və Günəşi göstər",
  ], [
    "Yeni ay", "Böyüyən aypara", "Birinci rüb", "Böyüyən qabarıq ay",
    "Bədirlənmiş ay", "Kiçilən qabarıq ay", "Sonuncu rüb", "Kiçilən aypara",
  ]),
  "bn-BD": messages([
    "চাঁদ ও সূর্য", "সূর্যোদয়", "সূর্যাস্ত",
    "সূর্যোদয় ও সূর্যাস্তের সময় দেখতে একটি শহর বেছে নিন বা ডিভাইসের অবস্থান ব্যবহার করুন।", "উপলব্ধ নয়",
    "অবস্থান", "অবস্থান ঠিক করুন",
    "এই ডিভাইসে সূর্যোদয়, সূর্যাস্ত ও নামাজের সময় হিসাব করতে একটি শহর বেছে নিন বা ডিভাইসের অবস্থান ব্যবহার করুন।",
    "চাঁদ ও সূর্য দেখান",
  ], [
    "নতুন চাঁদ", "বাড়তে থাকা বাঁকা চাঁদ", "প্রথম চতুর্থাংশ", "বাড়তে থাকা স্ফীত চাঁদ",
    "পূর্ণ চাঁদ", "কমতে থাকা স্ফীত চাঁদ", "শেষ চতুর্থাংশ", "কমতে থাকা বাঁকা চাঁদ",
  ]),
  "cs-CZ": messages([
    "Měsíc a Slunce", "Východ slunce", "Západ slunce",
    "Chcete-li zobrazit východ a západ slunce, vyberte město nebo použijte polohu zařízení.", "Nedostupné",
    "Poloha", "Nastavte polohu",
    "Vyberte město nebo použijte polohu zařízení k výpočtu východu a západu slunce a časů modliteb přímo v zařízení.",
    "Zobrazit Měsíc a Slunce",
  ], [
    "Nov", "Dorůstající srpek", "První čtvrť", "Dorůstající vypouklý Měsíc",
    "Úplněk", "Couvající vypouklý Měsíc", "Poslední čtvrť", "Couvající srpek",
  ]),
  "de-DE": messages([
    "Mond und Sonne", "Sonnenaufgang", "Sonnenuntergang",
    "Wähle eine Stadt oder verwende den Gerätestandort, um Sonnenaufgang und Sonnenuntergang anzuzeigen.", "Nicht verfügbar",
    "Standort", "Standort festlegen",
    "Wähle eine Stadt oder verwende den Gerätestandort, um Sonnenaufgang, Sonnenuntergang und Gebetszeiten auf diesem Gerät zu berechnen.",
    "Mond und Sonne anzeigen",
  ], [
    "Neumond", "Zunehmende Mondsichel", "Erstes Viertel", "Zunehmender Dreiviertelmond",
    "Vollmond", "Abnehmender Dreiviertelmond", "Letztes Viertel", "Abnehmende Mondsichel",
  ]),
  "el-GR": messages([
    "Σελήνη και ήλιος", "Ανατολή ηλίου", "Δύση ηλίου",
    "Επιλέξτε πόλη ή χρησιμοποιήστε την τοποθεσία της συσκευής για να δείτε την ανατολή και τη δύση του ήλιου.", "Μη διαθέσιμο",
    "Τοποθεσία", "Ορίστε τοποθεσία",
    "Επιλέξτε πόλη ή χρησιμοποιήστε την τοποθεσία της συσκευής για να υπολογιστούν σε αυτήν η ανατολή και η δύση του ήλιου και οι ώρες προσευχής.",
    "Εμφάνιση σελήνης και ήλιου",
  ], [
    "Νέα σελήνη", "Αύξων μηνίσκος", "Πρώτο τέταρτο", "Αύξουσα αμφίκυρτη σελήνη",
    "Πανσέληνος", "Φθίνουσα αμφίκυρτη σελήνη", "Τελευταίο τέταρτο", "Φθίνων μηνίσκος",
  ]),
  "fa-IR": messages([
    "ماه و خورشید", "طلوع خورشید", "غروب خورشید",
    "برای دیدن زمان طلوع و غروب خورشید، شهری را انتخاب کنید یا از موقعیت دستگاه استفاده کنید.", "در دسترس نیست",
    "موقعیت", "موقعیت را مشخص کنید",
    "برای محاسبهٔ زمان طلوع و غروب خورشید و اوقات نماز روی همین دستگاه، شهری را انتخاب کنید یا از موقعیت دستگاه استفاده کنید.",
    "نمایش ماه و خورشید",
  ], [
    "ماه نو", "هلال افزاینده", "تربیع اول", "ماه کوژ افزاینده",
    "ماه کامل", "ماه کوژ کاهنده", "تربیع آخر", "هلال کاهنده",
  ]),
  "fil-PH": messages([
    "Buwan at araw", "Pagsikat ng araw", "Paglubog ng araw",
    "Pumili ng lungsod o gamitin ang lokasyon ng device para makita ang pagsikat at paglubog ng araw.", "Hindi available",
    "Lokasyon", "Magtakda ng lokasyon",
    "Pumili ng lungsod o gamitin ang lokasyon ng device para kalkulahin dito ang oras ng pagsikat at paglubog ng araw at ang mga oras ng pagdarasal.",
    "Ipakita ang buwan at araw",
  ], [
    "Bagong buwan", "Papalaking gasuklay", "Unang kuwarter", "Papalaking umbok na buwan",
    "Kabilugan ng buwan", "Papaliit na umbok na buwan", "Huling kuwarter", "Papaliit na gasuklay",
  ]),
  "he-IL": messages([
    "הירח והשמש", "זריחה", "שקיעה",
    "בחרו עיר או השתמשו במיקום המכשיר כדי להציג את שעות הזריחה והשקיעה.", "לא זמין",
    "מיקום", "הגדירו מיקום",
    "בחרו עיר או השתמשו במיקום המכשיר כדי לחשב במכשיר עצמו את זמני הזריחה, השקיעה והתפילה.",
    "הצגת הירח והשמש",
  ], [
    "ירח חדש", "סהר מתמלא", "רבע ראשון", "ירח תפוח מתמלא",
    "ירח מלא", "ירח תפוח מתמעט", "רבע אחרון", "סהר מתמעט",
  ]),
  "hi-IN": messages([
    "चंद्रमा और सूर्य", "सूर्योदय", "सूर्यास्त",
    "सूर्योदय और सूर्यास्त का समय देखने के लिए शहर चुनें या डिवाइस की लोकेशन का उपयोग करें।", "उपलब्ध नहीं",
    "स्थान", "स्थान सेट करें",
    "इस डिवाइस पर सूर्योदय, सूर्यास्त और नमाज़ के समय की गणना करने के लिए शहर चुनें या डिवाइस की लोकेशन का उपयोग करें।",
    "चंद्रमा और सूर्य दिखाएँ",
  ], [
    "नवचंद्र", "बढ़ता दरांतीनुमा चाँद", "पहली चौथाई", "बढ़ता उभरा चाँद",
    "पूर्ण चंद्र", "घटता उभरा चाँद", "अंतिम चौथाई", "घटता दरांतीनुमा चाँद",
  ]),
  "hu-HU": messages([
    "Hold és Nap", "Napkelte", "Napnyugta",
    "A napkelte és napnyugta megjelenítéséhez válasszon várost, vagy használja az eszköz helyadatait.", "Nem érhető el",
    "Hely", "Állítsa be a helyet",
    "Válasszon egy várost, vagy használja az eszköz helyadatait a napkelte, a napnyugta és az imaidőpontok eszközön történő kiszámításához.",
    "Hold és Nap megjelenítése",
  ], [
    "Újhold", "Növő holdsarló", "Első negyed", "Növő domború Hold",
    "Telihold", "Fogyó domború Hold", "Utolsó negyed", "Fogyó holdsarló",
  ]),
  "id-ID": messages([
    "Bulan dan matahari", "Matahari terbit", "Matahari terbenam",
    "Pilih kota atau gunakan lokasi perangkat untuk melihat waktu terbit dan terbenam matahari.", "Tidak tersedia",
    "Lokasi", "Atur lokasi",
    "Pilih kota atau gunakan lokasi perangkat untuk menghitung waktu terbit dan terbenam matahari serta waktu salat di perangkat ini.",
    "Tampilkan bulan dan matahari",
  ], [
    "Bulan baru", "Sabit awal", "Kuartal pertama", "Cembung awal",
    "Bulan purnama", "Cembung akhir", "Kuartal terakhir", "Sabit akhir",
  ]),
  "it-IT": messages([
    "Luna e Sole", "Alba", "Tramonto",
    "Scegli una città o usa la posizione del dispositivo per visualizzare alba e tramonto.", "Non disponibile",
    "Posizione", "Imposta una posizione",
    "Scegli una città o usa la posizione del dispositivo per calcolare alba, tramonto e orari delle preghiere su questo dispositivo.",
    "Mostra Luna e Sole",
  ], [
    "Luna nuova", "Falce crescente", "Primo quarto", "Gibbosa crescente",
    "Luna piena", "Gibbosa calante", "Ultimo quarto", "Falce calante",
  ]),
  "ja-JP": messages([
    "月と太陽", "日の出", "日の入り", "日の出と日の入りの時刻を表示するには、都市を選ぶか端末の位置情報を使います。", "表示できません",
    "位置情報", "場所を設定",
    "この端末で日の出、日の入り、礼拝の時刻を計算するには、都市を選ぶか端末の位置情報を使います。",
    "月と太陽を表示",
  ], [
    "新月", "満ちていく細い月", "上弦の月", "満ちていく凸月",
    "満月", "欠けていく凸月", "下弦の月", "欠けていく細い月",
  ]),
  "ko-KR": messages([
    "달과 태양", "일출", "일몰", "일출과 일몰 시간을 보려면 도시를 선택하거나 기기 위치를 사용하세요.", "표시할 수 없음",
    "위치", "위치 설정",
    "이 기기에서 일출, 일몰 및 기도 시간을 계산하려면 도시를 선택하거나 기기 위치를 사용하세요.",
    "달과 태양 표시",
  ], [
    "삭", "초승달", "상현달", "차오르는 볼록달", "보름달", "기우는 볼록달", "하현달", "그믐달",
  ]),
  "ms-MY": messages([
    "Bulan dan matahari", "Matahari terbit", "Matahari terbenam",
    "Pilih bandar atau gunakan lokasi peranti untuk memaparkan waktu matahari terbit dan terbenam.", "Tidak tersedia",
    "Lokasi", "Tetapkan lokasi",
    "Pilih bandar atau gunakan lokasi peranti untuk mengira waktu matahari terbit dan terbenam serta waktu solat pada peranti ini.",
    "Paparkan bulan dan matahari",
  ], [
    "Bulan baharu", "Sabit membesar", "Suku pertama", "Bulan cembung membesar",
    "Bulan purnama", "Bulan cembung mengecil", "Suku terakhir", "Sabit mengecil",
  ]),
  "my-MM": messages([
    "လနှင့် နေ", "နေထွက်ချိန်", "နေဝင်ချိန်",
    "နေထွက်ချိန်နှင့် နေဝင်ချိန်ကို ကြည့်ရန် မြို့တစ်ခုကို ရွေးပါ သို့မဟုတ် စက်၏တည်နေရာကို အသုံးပြုပါ။", "မရနိုင်ပါ",
    "တည်နေရာ", "တည်နေရာ သတ်မှတ်ပါ",
    "ဤစက်တွင် နေထွက်ချိန်၊ နေဝင်ချိန်နှင့် ဝတ်ပြုချိန်များကို တွက်ချက်ရန် မြို့တစ်ခုကို ရွေးပါ သို့မဟုတ် စက်၏တည်နေရာကို အသုံးပြုပါ။",
    "လနှင့် နေကို ပြပါ",
  ], [
    "လကွယ်", "လဆန်း လခြမ်းကွေး", "ပထမ လခြမ်း", "လဆန်း ခုံးလ",
    "လပြည့်", "လဆုတ် ခုံးလ", "နောက်ဆုံး လခြမ်း", "လဆုတ် လခြမ်းကွေး",
  ]),
  "nl-NL": messages([
    "Maan en zon", "Zonsopkomst", "Zonsondergang",
    "Kies een stad of gebruik de locatie van je apparaat om zonsopkomst en zonsondergang te zien.", "Niet beschikbaar",
    "Locatie", "Stel een locatie in",
    "Kies een stad of gebruik de locatie van je apparaat om zonsopkomst, zonsondergang en gebedstijden op dit apparaat te berekenen.",
    "Maan en zon tonen",
  ], [
    "Nieuwe maan", "Wassende maansikkel", "Eerste kwartier", "Wassende maan (meer dan half)",
    "Volle maan", "Afnemende maan (meer dan half)", "Laatste kwartier", "Afnemende maansikkel",
  ]),
  "pa-Guru-IN": messages([
    "ਚੰਦ ਅਤੇ ਸੂਰਜ", "ਸੂਰਜ ਚੜ੍ਹਨ ਦਾ ਸਮਾਂ", "ਸੂਰਜ ਡੁੱਬਣ ਦਾ ਸਮਾਂ",
    "ਸੂਰਜ ਚੜ੍ਹਨ ਅਤੇ ਡੁੱਬਣ ਦਾ ਸਮਾਂ ਵੇਖਣ ਲਈ ਸ਼ਹਿਰ ਚੁਣੋ ਜਾਂ ਡਿਵਾਈਸ ਦਾ ਟਿਕਾਣਾ ਵਰਤੋ।", "ਉਪਲਬਧ ਨਹੀਂ",
    "ਟਿਕਾਣਾ", "ਟਿਕਾਣਾ ਸੈੱਟ ਕਰੋ",
    "ਇਸ ਡਿਵਾਈਸ ਉੱਤੇ ਸੂਰਜ ਚੜ੍ਹਨ, ਡੁੱਬਣ ਅਤੇ ਨਮਾਜ਼ ਦੇ ਸਮੇਂ ਦੀ ਗਣਨਾ ਕਰਨ ਲਈ ਸ਼ਹਿਰ ਚੁਣੋ ਜਾਂ ਡਿਵਾਈਸ ਦਾ ਟਿਕਾਣਾ ਵਰਤੋ।",
    "ਚੰਦ ਅਤੇ ਸੂਰਜ ਦਿਖਾਓ",
  ], [
    "ਨਵਾਂ ਚੰਦ", "ਵਧਦਾ ਪਤਲਾ ਚੰਦ", "ਪਹਿਲੀ ਚੌਥਾਈ", "ਵਧਦਾ ਉੱਭਰਿਆ ਚੰਦ",
    "ਪੂਰਾ ਚੰਦ", "ਘਟਦਾ ਉੱਭਰਿਆ ਚੰਦ", "ਆਖ਼ਰੀ ਚੌਥਾਈ", "ਘਟਦਾ ਪਤਲਾ ਚੰਦ",
  ]),
  "pl-PL": messages([
    "Księżyc i Słońce", "Wschód słońca", "Zachód słońca",
    "Wybierz miasto lub użyj lokalizacji urządzenia, aby wyświetlić godziny wschodu i zachodu słońca.", "Niedostępne",
    "Lokalizacja", "Ustaw lokalizację",
    "Wybierz miasto lub użyj lokalizacji urządzenia, aby obliczyć na tym urządzeniu godziny wschodu i zachodu słońca oraz modlitw.",
    "Pokazuj Księżyc i Słońce",
  ], [
    "Nów", "Sierp przybywający", "Pierwsza kwadra", "Księżyc garbaty przybywający",
    "Pełnia", "Księżyc garbaty ubywający", "Ostatnia kwadra", "Sierp ubywający",
  ]),
  "pt-BR": messages([
    "Lua e Sol", "Nascer do sol", "Pôr do sol",
    "Escolha uma cidade ou use a localização do dispositivo para ver o nascer e o pôr do sol.", "Indisponível",
    "Localização", "Defina uma localização",
    "Escolha uma cidade ou use a localização do dispositivo para calcular neste dispositivo o nascer e o pôr do sol e os horários de oração.",
    "Mostrar Lua e Sol",
  ], [
    "Lua nova", "Lua crescente", "Quarto crescente", "Lua gibosa crescente",
    "Lua cheia", "Lua gibosa minguante", "Quarto minguante", "Lua minguante",
  ]),
  "ro-RO": messages([
    "Luna și Soarele", "Răsărit", "Apus",
    "Alegeți un oraș sau folosiți locația dispozitivului pentru a afișa răsăritul și apusul.", "Indisponibil",
    "Locație", "Setați o locație",
    "Alegeți un oraș sau folosiți locația dispozitivului pentru a calcula pe acest dispozitiv răsăritul, apusul și orele de rugăciune.",
    "Afișează Luna și Soarele",
  ], [
    "Lună nouă", "Semilună în creștere", "Primul pătrar", "Lună convexă în creștere",
    "Lună plină", "Lună convexă în descreștere", "Ultimul pătrar", "Semilună în descreștere",
  ]),
  "sv-SE": messages([
    "Månen och solen", "Soluppgång", "Solnedgång",
    "Välj en stad eller använd enhetens plats för att visa soluppgång och solnedgång.", "Inte tillgänglig",
    "Plats", "Ange en plats",
    "Välj en stad eller använd enhetens plats för att beräkna soluppgång, solnedgång och bönetider på den här enheten.",
    "Visa månen och solen",
  ], [
    "Nymåne", "Tilltagande månskära", "Första kvarteret", "Tilltagande kullrig måne",
    "Fullmåne", "Avtagande kullrig måne", "Sista kvarteret", "Avtagande månskära",
  ]),
  "sw-KE": messages([
    "Mwezi na jua", "Macheo", "Machweo",
    "Chagua mji au tumia eneo la kifaa kuona saa za macheo na machweo.", "Haipatikani",
    "Eneo", "Weka eneo",
    "Chagua mji au tumia eneo la kifaa kukokotoa saa za macheo, machweo na sala kwenye kifaa hiki.",
    "Onyesha mwezi na jua",
  ], [
    "Mwezi mpya", "Hilali inayoongezeka", "Robo ya kwanza", "Mwezi unaoongezeka (zaidi ya nusu)",
    "Mwezi mpevu", "Mwezi unaopungua (zaidi ya nusu)", "Robo ya mwisho", "Hilali inayopungua",
  ]),
  "ta-IN": messages([
    "நிலவும் சூரியனும்", "சூரிய உதயம்", "சூரிய அஸ்தமனம்",
    "சூரிய உதயம் மற்றும் அஸ்தமன நேரங்களைக் காண நகரத்தைத் தேர்ந்தெடுக்கவும் அல்லது சாதனத்தின் இருப்பிடத்தைப் பயன்படுத்தவும்.", "கிடைக்கவில்லை",
    "இருப்பிடம்", "இருப்பிடத்தை அமைக்கவும்",
    "இந்தச் சாதனத்தில் சூரிய உதயம், அஸ்தமனம் மற்றும் தொழுகை நேரங்களைக் கணக்கிட நகரத்தைத் தேர்ந்தெடுக்கவும் அல்லது சாதனத்தின் இருப்பிடத்தைப் பயன்படுத்தவும்.",
    "நிலவையும் சூரியனையும் காட்டவும்",
  ], [
    "புதுநிலவு", "வளரும் பிறை", "முதல் கால்பகுதி", "வளரும் குவிநிலவு",
    "முழுநிலவு", "தேயும் குவிநிலவு", "கடைசிக் கால்பகுதி", "தேயும் பிறை",
  ]),
  "th-TH": messages([
    "ดวงจันทร์และดวงอาทิตย์", "พระอาทิตย์ขึ้น", "พระอาทิตย์ตก",
    "เลือกเมืองหรือใช้ตำแหน่งของอุปกรณ์เพื่อดูเวลาพระอาทิตย์ขึ้นและตก", "ไม่พร้อมใช้งาน",
    "ตำแหน่ง", "ตั้งค่าตำแหน่ง",
    "เลือกเมืองหรือใช้ตำแหน่งของอุปกรณ์เพื่อคำนวณเวลาพระอาทิตย์ขึ้น พระอาทิตย์ตก และเวลาละหมาดบนอุปกรณ์นี้",
    "แสดงดวงจันทร์และดวงอาทิตย์",
  ], [
    "เดือนดับ", "จันทร์เสี้ยวข้างขึ้น", "จันทร์ครึ่งดวงข้างขึ้น", "จันทร์เกือบเต็มดวงข้างขึ้น",
    "จันทร์เต็มดวง", "จันทร์เกือบเต็มดวงข้างแรม", "จันทร์ครึ่งดวงข้างแรม", "จันทร์เสี้ยวข้างแรม",
  ]),
  "tr-TR": messages([
    "Ay ve Güneş", "Gün doğumu", "Gün batımı",
    "Gün doğumu ve gün batımını görmek için bir şehir seçin veya cihaz konumunu kullanın.", "Kullanılamıyor",
    "Konum", "Konum ayarlayın",
    "Gün doğumu, gün batımı ve namaz vakitlerini bu cihazda hesaplamak için bir şehir seçin veya cihaz konumunu kullanın.",
    "Ayı ve güneşi göster",
  ], [
    "Yeni ay", "Büyüyen hilal", "İlk dördün", "Büyüyen şişkin ay",
    "Dolunay", "Küçülen şişkin ay", "Son dördün", "Küçülen hilal",
  ]),
  "uk-UA": messages([
    "Місяць і Сонце", "Схід Сонця", "Захід Сонця",
    "Виберіть місто або скористайтеся місцеположенням пристрою, щоб побачити час сходу й заходу Сонця.", "Недоступно",
    "Місцеположення", "Укажіть місцеположення",
    "Виберіть місто або скористайтеся місцеположенням пристрою, щоб на цьому пристрої обчислити час сходу й заходу Сонця та час молитов.",
    "Показувати Місяць і Сонце",
  ], [
    "Молодик", "Зростаючий серп", "Перша чверть", "Зростаючий опуклий Місяць",
    "Повня", "Спадний опуклий Місяць", "Остання чверть", "Спадний серп",
  ]),
  "ur-PK": messages([
    "چاند اور سورج", "طلوعِ آفتاب", "غروبِ آفتاب",
    "طلوع و غروب کا وقت دیکھنے کے لیے کوئی شہر منتخب کریں یا آلے کا مقام استعمال کریں۔", "دستیاب نہیں",
    "مقام", "مقام مقرر کریں",
    "اسی آلے پر طلوع و غروب اور نماز کے اوقات کا حساب لگانے کے لیے کوئی شہر منتخب کریں یا آلے کا مقام استعمال کریں۔",
    "چاند اور سورج دکھائیں",
  ], [
    "نیا چاند", "بڑھتا ہلال", "پہلی چوتھائی", "بڑھتا ابھرا چاند",
    "پورا چاند", "گھٹتا ابھرا چاند", "آخری چوتھائی", "گھٹتا ہلال",
  ]),
  "vi-VN": messages([
    "Trăng và mặt trời", "Mặt trời mọc", "Mặt trời lặn",
    "Chọn thành phố hoặc dùng vị trí thiết bị để xem giờ mặt trời mọc và lặn.", "Không có",
    "Vị trí", "Đặt vị trí",
    "Chọn thành phố hoặc dùng vị trí thiết bị để tính giờ mặt trời mọc, mặt trời lặn và giờ cầu nguyện ngay trên thiết bị này.",
    "Hiển thị trăng và mặt trời",
  ], [
    "Trăng non", "Trăng lưỡi liềm đầu kỳ", "Thượng huyền", "Trăng khuyết đầu kỳ",
    "Trăng tròn", "Trăng khuyết cuối kỳ", "Hạ huyền", "Trăng lưỡi liềm cuối kỳ",
  ]),
};

export function astronomyMessagesFor(locale) {
  return Object.hasOwn(catalogs, locale) ? catalogs[locale] : catalogs["ar-AE"];
}
