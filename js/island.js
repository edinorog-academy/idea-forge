// IDEA FORGE — «Остров чудо-штук» (прототип игрового цикла)
// Игрок собирает изобретение: предмет + чудо-свойство (+ улучшение).
// У каждого жителя несколько РАЗНЫХ способов помочь. Мир реагирует на любое изобретение.
// Прогресс хранится только в localStorage под своим ключом и не трогает данные основного приложения.
(function () {
  "use strict";

  const SAVE_KEY = "ideaforge.island.v1";

  // ---------- Свойства (теги) ----------
  const TAGS = {
    catch: { icon: "🫴", name: "ловит" },
    cover: { icon: "⛱️", name: "укрывает" },
    light_w: { icon: "🪶", name: "лёгкое" },
    high: { icon: "⬆️", name: "высота" },
    pull: { icon: "🧲", name: "притягивает" },
    wind: { icon: "🌬️", name: "ветер" },
    warm: { icon: "🔥", name: "тепло" },
    sound: { icon: "🔊", name: "звук" },
    shake: { icon: "〰️", name: "трясёт" },
    glow: { icon: "💡", name: "свет" },
    soft: { icon: "☁️", name: "мягкое" },
    water: { icon: "💧", name: "вода" },
    jump: { icon: "⤴️", name: "прыжок" },
    big: { icon: "🐘", name: "огромное" },
    grow: { icon: "🌱", name: "растёт" },
    sticky: { icon: "🍯", name: "липкое" },
    cold: { icon: "❄️", name: "холод" },
    tow: { icon: "🪢", name: "тащит" },
    soak: { icon: "🧽", name: "впитывает" },
    float: { icon: "🛟", name: "плавает" },
    quiet: { icon: "🤫", name: "тишина" }
  };

  // g — род слова: m / f / n (для названия изобретения)
  const BASES = [
    { id: "umbrella", icon: "🌂", name: "зонт", g: "m", tags: ["catch", "cover"] },
    { id: "bucket", icon: "🪣", name: "ведро", g: "n", tags: ["catch"] },
    { id: "balloon", icon: "🎈", name: "воздушный шар", g: "m", tags: ["light_w", "high"] },
    { id: "magnet", icon: "🧲", name: "магнит", g: "m", tags: ["pull"] },
    { id: "dryer", icon: "💨", name: "фен", g: "m", tags: ["wind", "warm"] },
    { id: "drum", icon: "🥁", name: "барабан", g: "m", tags: ["sound", "shake"] },
    { id: "torch", icon: "🔦", name: "фонарик", g: "m", tags: ["glow"] },
    { id: "pillow", icon: "🛏️", name: "подушка", g: "f", tags: ["soft"] },
    { id: "sprinkler", icon: "🚿", name: "поливалка", g: "f", tags: ["water"] },
    { id: "spring", icon: "➰", name: "пружина", g: "f", tags: ["jump"] },
    { id: "freezer", icon: "🧊", name: "морозилка", g: "f", tags: ["cold"] },
    { id: "rope", icon: "🪢", name: "верёвка", g: "f", tags: ["tow"] },
    { id: "sponge", icon: "🧽", name: "губка", g: "f", tags: ["soak", "soft"] },
    { id: "trampoline", icon: "🤸", name: "батут", g: "m", tags: ["jump", "soft"] },
    { id: "musicbox", icon: "🎶", name: "музыкальная шкатулка", g: "f", tags: ["sound"] },
    { id: "tent", icon: "⛺", name: "палатка", g: "f", tags: ["cover"] }
  ];

  const MODS = [
    { id: "growing", icon: "🌱", forms: { m: "растущий", f: "растущая", n: "растущее" }, tags: ["high", "big", "grow"] },
    { id: "inflatable", icon: "🫧", forms: { m: "надувной", f: "надувная", n: "надувное" }, tags: ["light_w", "soft"] },
    { id: "sticky", icon: "🍯", forms: { m: "липкий", f: "липкая", n: "липкое" }, tags: ["sticky"] },
    { id: "icy", icon: "❄️", forms: { m: "ледяной", f: "ледяная", n: "ледяное" }, tags: ["cold"], removes: ["warm"] },
    { id: "singing", icon: "🎵", forms: { m: "поющий", f: "поющая", n: "поющее" }, tags: ["sound"] },
    { id: "glowing", icon: "✨", forms: { m: "светящийся", f: "светящаяся", n: "светящееся" }, tags: ["glow"] },
    { id: "bouncy", icon: "🦘", forms: { m: "прыгучий", f: "прыгучая", n: "прыгучее" }, tags: ["jump"] },
    { id: "whirling", icon: "🌪️", forms: { m: "вертящийся", f: "вертящаяся", n: "вертящееся" }, tags: ["wind"] },
    { id: "fluffy", icon: "🐑", forms: { m: "пушистый", f: "пушистая", n: "пушистое" }, tags: ["soft", "warm"] },
    { id: "magnetic", icon: "🧲", forms: { m: "намагниченный", f: "намагниченная", n: "намагниченное" }, tags: ["pull"] },
    { id: "quiet", icon: "🤫", forms: { m: "тихий", f: "тихая", n: "тихое" }, tags: ["quiet"], removes: ["sound", "shake"] },
    { id: "floating", icon: "🛟", forms: { m: "плавучий", f: "плавучая", n: "плавучее" }, tags: ["float", "light_w"] }
  ];

  // ---------- Жители и их задачи ----------
  // Каждый route — отдельный способ помочь. need — свойства, которые должны быть у изобретения.
  // flaw — побочный эффект, который можно исправить улучшением (fix — любое из свойств).
  const RESIDENTS = [
    {
      id: "hedgehog", icon: "🦔", name: "Ёжик Колюша", place: "Яблоневый холм",
      sky: "linear-gradient(#bfe9ff, #e8f9d9)",
      lock: "growing",
      intro: "Колюша мечтает о яблоке с самой верхней ветки. Лазать он не умеет, а дерево слишком крепкое для его лапок.",
      deliver: "goal",
      routes: [
        { id: "reach", need: ["catch", "high"], title: "Дотянуться и поймать",
          teaser: "Можно подняться к яблоку вместе с тем, во что оно упадёт.",
          text: "Раз — и изобретение уже у самой ветки! Яблоко скатилось внутрь и плавно спустилось к Колюше." },
        { id: "shake", need: ["shake"], title: "Уговорить дерево",
          teaser: "Дерево может само поделиться яблоком, если его хорошенько расшевелить.",
          text: "БУМ-БУМ! Дерево задрожало от ритма, ветки закачались — и яблоко сорвалось вниз.",
          flaw: { text: "Прямо Колюше на макушку! Ой. Вкусно, но больно.", fix: ["soft", "catch"],
            fixed: "Оно мягко приземлилось — Колюша цел и с яблоком!" } },
        { id: "stick", need: ["sticky", "high"], title: "Приклеить и спустить",
          teaser: "А что, если яблоко само за что-нибудь зацепится?",
          text: "Вверх-вверх… шлёп! Яблоко прилипло к липкому боку, и изобретение аккуратно спустило его вниз." },
        { id: "blow", need: ["wind", "high"], title: "Сдуть с ветки",
          teaser: "Сильный поток наверху справится там, куда лапы не достают.",
          text: "Ууух! Ветер высоко-высоко качнул ветку, и яблоко полетело вниз.",
          flaw: { text: "Но оно укатилось в колючие кусты. Ищи теперь!", fix: ["soft"],
            fixed: "Оно плюхнулось на мягкое — целёхонькое!" } },
        { id: "grow", need: ["water", "grow"], title: "Вырастить своё",
          teaser: "А может, вообще не трогать эту яблоню?",
          text: "Поливалка полила землю у норки волшебной растущей водой — и выросла маленькая яблонька с яблоком прямо на уровне носа Колюши!" },
        { id: "jump", need: ["jump"], title: "Допрыгнуть",
          teaser: "Иногда не яблоко должно спуститься, а кто-то — подняться.",
          text: "Колюша подпрыгнул выше куста, выше забора — хвать яблоко!",
          flaw: { text: "Но приземлился он прямо на спину. Ай-ай!", fix: ["soft"],
            fixed: "А посадка — мягкая, как на облако. Ура!" } }
      ],
      traps: {
        pull: "Магнит потянулся к яблоку… но яблоки не железные. Зато к нему прилипла ложка Колюши!",
        glow: "Яблоко стало отлично видно. Только висит оно всё так же высоко.",
        cold: "Яблоко покрылось инеем и стало похоже на ёлочную игрушку. Висит.",
        sound: "Колюша послушал песенку. Приятно, но яблоко не шелохнулось.",
        water: "Под яблоней появилась лужа. Яблоко в ней красиво отражается — и только.",
        light_w: "Изобретение чуть-чуть взлетело и зависло. Похоже, ему чего-то не хватает."
      }
    },
    {
      id: "snowman", icon: "⛄", name: "Снеговик Пломбир", place: "Жаркий пляж",
      sky: "linear-gradient(#ffe7a3, #fff6dd 60%, #f9e1a8)",
      lock: "icy",
      intro: "Пломбир приехал на море и уже начал подтаивать. Помоги ему остаться снеговиком до конца каникул!",
      deliver: null,
      routes: [
        { id: "breeze", need: ["cold", "wind"], title: "Морозный ветерок",
          teaser: "Что сделает жару приятнее, если это немного заморозить?",
          text: "Вжжж — над пляжем подул морозный ветерок. Пломбир блаженно зажмурился и снова стал крепким." },
        { id: "shade", need: ["cover"], title: "Спрятать в тень",
          teaser: "От солнца можно укрыться.",
          text: "Над Пломбиром раскрылась тень.",
          flaw: { text: "Таять он стал медленнее… но всё-таки капает.", fix: ["cold", "wind"],
            fixed: "В тени стало прохладно и свежо — Пломбир больше не капает!" } },
        { id: "snowfall", need: ["water", "cold"], title: "Свой снегопад",
          teaser: "Чем можно «подлить» снеговику новых сил?",
          text: "Поливалка выпустила вместо капель снежинки — пошёл маленький снегопад, и Пломбир заново слепил себе бока!" },
        { id: "mountain", need: ["light_w", "high"], title: "Улететь к холоду",
          teaser: "А если не холод привезти к Пломбиру, а Пломбира — к холоду?",
          text: "Пломбир поднялся в небо и полетел к снежной горе.",
          flaw: { text: "Но по дороге солнце припекло, и прилетел он худеньким.", fix: ["cold"],
            fixed: "Он долетел до вершины в холодке — целый и довольный. Обещал присылать открытки!" } },
        { id: "bed", need: ["soft", "cold"], title: "Холодная постель",
          teaser: "Снеговикам тоже нужно где-то отдыхать.",
          text: "Пломбир улёгся на мягкое и холодное и проспал всю жару в прохладе." },
        { id: "house", need: ["cold", "big"], title: "Кусочек зимы",
          teaser: "Хорошо бы у Пломбира был свой собственный кусочек зимы.",
          text: "Изобретение разрослось в целый ледяной домик! Пломбир живёт в нём и выходит купаться по вечерам." }
      ],
      traps: {
        warm: "Ой-ой! Тёплый воздух — Пломбир тает ещё быстрее!",
        glow: "Стало ещё ярче. Пломбир щурится, а прохладнее не стало.",
        shake: "Пломбир затрясся, и у него отвалилась морковка! Приставили обратно. Но жарко по-прежнему.",
        water: "Пломбира полили обычной водой… теперь он тает и мокнет одновременно.",
        jump: "Пломбир попрыгал. От прыжков стало только жарче.",
        pull: "Магнит притянул ведёрко Пломбира. Шляпа есть — прохлады нет."
      }
    },
    {
      id: "seal", icon: "🦭", name: "Тюлень Боцман", place: "Туманная бухта",
      sky: "linear-gradient(#9fb6c9, #d6e2ea 55%, #5aa3c8 56%, #2f7fae)",
      lock: "torch",
      intro: "Над бухтой лёг густой туман, а маяк сломался. Жестяные кораблики друзей Боцмана кружат в белой мгле и не видят причал.",
      deliver: "goal",
      routes: [
        { id: "beacon", need: ["glow", "high"], title: "Огонёк в вышине",
          teaser: "Что видно издалека, даже сквозь туман?",
          text: "Высоко над бухтой зажёгся яркий огонёк. Кораблики увидели его и один за другим поплыли к причалу." },
        { id: "signal", need: ["sound"], title: "Звуковой сигнал",
          teaser: "В тумане помогают не только глаза.",
          text: "Над водой разнёсся громкий сигнал: бум-бум, ту-ту!",
          flaw: { text: "Кораблики услышали… но в тумане не поняли, откуда звук, и закружили ещё сильнее.", fix: ["glow"],
            fixed: "Звук плюс огонёк — кораблики и слышат, и видят, куда плыть. Все дома!" } },
        { id: "clear", need: ["wind", "big"], title: "Разогнать туман",
          teaser: "Туман можно не пробивать, а просто… убрать.",
          text: "Огромный поток воздуха свернул туман, как одеяло. Бухта видна насквозь — кораблики плывут домой!" },
        { id: "attract", need: ["pull", "big"], title: "Притянуть кораблики",
          teaser: "Кораблики-то жестяные…",
          text: "Великанский магнит потянул к себе все кораблики разом!",
          flaw: { text: "Но они звонко стукнулись друг о друга. Бамс! Вмятины.", fix: ["soft"],
            fixed: "Кораблики мягко ткнулись в надувной бок. Ни одной вмятины!" } },
        { id: "path", need: ["water", "glow"], title: "Светящаяся дорожка",
          teaser: "Дорогу можно не показать сверху, а нарисовать прямо по воде.",
          text: "Поливалка разлила по волнам светящиеся капли, и через бухту протянулась сияющая дорожка — прямо к причалу!" }
      ],
      traps: {
        jump: "Кораблики подпрыгнули на волнах — но так и не поняли, куда плыть.",
        sticky: "К изобретению прилипло облачко тумана. Одно. А их тут тысячи.",
        warm: "Тёплый ветерок разогнал туман у самого носа Боцмана. Для всей бухты маловато.",
        cold: "Туман превратился в иней на усах Боцмана. Но в бухте его ещё полно.",
        catch: "Изобретение поймало немного тумана. Но кораблики так и не видят причал.",
        glow: "Огонёк светит у самой воды — в густом тумане его почти не видно."
      }
    },
    {
      id: "penguin", icon: "🐧", name: "Пингвин Кубик", place: "Дрейфующая льдина",
      sky: "linear-gradient(#cfeaff, #eaf6ff 56%, #6ec1e4 57%, #3d9bc7)",
      lock: "rope", deliver: "hero",
      intro: "Кубик задремал на льдине, а проснулся посреди моря: течение унесло его от берега. Ужин в иглу стынет, а плыть пингвин не хочет — он только что причесался.",
      routes: [
        { id: "stick", need: ["tow", "sticky"], title: "Зацепить и подтянуть",
          teaser: "Берег сам не придёт. Но за него можно зацепиться.",
          text: "Липкий конец шлёпнулся прямо на иглу и прилип. Кубик потянул — и льдина поплыла к берегу." },
        { id: "sail", need: ["catch", "wind"], title: "Поймать ветер",
          teaser: "Воздух умеет толкать, если его как следует поймать.",
          text: "Ветер надул изобретение, как парус, и льдина понеслась к берегу.",
          flaw: { text: "Но тормозов у льдины нет: она врезалась в берег, и Кубик кувыркнулся в снег.", fix: ["soft"],
            fixed: "Подошла она к берегу тихонько и мягко — ни одного кувырка." } },
        { id: "bridge", need: ["grow", "big"], title: "Мост из ничего",
          teaser: "Что, если дорогу вырастить прямо над водой?",
          text: "Из льдины рванул вверх и вперёд огромный росток и лёг мостом до самого берега.",
          flaw: { text: "Но мост качается, а лапы скользкие — Кубик едет по нему на животе.", fix: ["sticky"],
            fixed: "Липкая кора держала лапы, и Кубик чинно прошёл по мосту, как по ковру." } },
        { id: "balloon", need: ["light_w", "high"], title: "Лететь над волнами",
          teaser: "Иногда проще не плыть, а оторваться от воды.",
          text: "Изобретение подняло Кубика над волнами, и он полетел к берегу.",
          flaw: { text: "Но куда лететь, оно не знает: Кубик пронёсся над иглу и приземлился где-то в соседней стране.", fix: ["pull", "sticky"],
            fixed: "А потянуло его точно к иглу, и он приземлился у самой двери." } },
        { id: "icepath", need: ["water", "cold"], title: "Ледяная дорожка",
          teaser: "Море — это просто очень много воды. А воду можно заморозить.",
          text: "Струи на лету превратились в лёд, и от льдины к берегу протянулась ледяная дорожка.",
          flaw: { text: "Но дорожка гладкая, как каток: Кубик поехал по ней и не смог остановиться.", fix: ["sticky", "soft"],
            fixed: "На такой дорожке лапы не скользят — Кубик дошёл до иглу спокойным шагом." } },
        { id: "ring", need: ["float", "tow"], title: "Круг на верёвке",
          teaser: "Если нельзя дойти, можно доплыть — только не самому.",
          text: "Спасательный круг шлёпнулся рядом, и друзья на берегу вытянули Кубика на верёвке, как рыбку." }
      ],
      traps: {
        pull: "Магнит потянулся к берегу, но льдина не железная. Зато к ней приплыла консервная банка.",
        warm: "Тёплый воздух — и льдина начала таять! Кубик стоит уже на льдинке размером с коврик.",
        sound: "Эхо покатилось по воде, а льдина и не подумала плыть. Пингвин получил только звон в ушах.",
        glow: "На воде заиграли блики — красиво, но льдина дрейфует, как дрейфовала.",
        shake: "Льдина затряслась, и Кубик едва не свалился в воду. Берег не ближе.",
        jump: "Кубик подпрыгнул и шлёпнулся обратно на льдину. Только брызги.",
        cover: "Над Кубиком раскрылась тень. Сухо и прохладно, но домой не ближе.",
        soak: "Губка впитала немного моря… но море от этого не кончилось."
      }
    },
    {
      id: "bear", icon: "🐻", name: "Мишка Ворчун", place: "Сонная берлога",
      sky: "linear-gradient(#26335f, #4d5593 62%, #2d3763)",
      lock: "musicbox",
      intro: "Завтра у Ворчуна важный день — зимняя спячка. А он ворочается уже третий час: то светло, то шумно, то как-то неуютно. Ему бы просто выспаться!",
      routes: [
        { id: "lullaby", need: ["sound", "soft"], title: "Колыбельная",
          teaser: "Звук, который не будит, а укачивает.",
          text: "Тихая мелодия закружилась по берлоге, и Ворчун засопел." },
        { id: "blanket", need: ["warm", "soft"], title: "Тёплое облако",
          teaser: "Холодно спать плохо. Но и слишком жарко — тоже.",
          text: "Пушистое тёплое облако накрыло Ворчуна, и он свернулся калачиком.",
          flaw: { text: "Только скоро под ним стало так жарко, что медведь сбросил всё и снова ворочается.", fix: ["wind"],
            fixed: "А лёгкий сквознячок остужал воздух, и под одеялом было в самый раз." } },
        { id: "darkquiet", need: ["cover", "quiet"], title: "Тёмный тихий уголок",
          teaser: "Иногда нужно не добавить уюта, а убрать лишнее.",
          text: "Над кроватью сомкнулся полог, звуки пропали — и берлога стала самым тёмным и тихим местом на свете." },
        { id: "rain", need: ["water", "soft"], title: "Дождик по крыше",
          teaser: "Ровный шорох — лучшее снотворное, говорят.",
          text: "По крыше зашуршал мягкий дождик: кап-кап-кап. Ворчун улыбнулся во сне." },
        { id: "frogs", need: ["glow", "jump"], title: "Занять соседей",
          teaser: "Шумят-то на самом деле лягушки с болота. А если дать им занятие?",
          text: "Светящийся прыгучий шарик перелетел на болото. Лягушки погнались за ним и замолчали — им тоже захотелось спать." },
        { id: "cradle", need: ["soft", "wind"], title: "Качающийся гамак",
          teaser: "Укачивает ведь не только музыка.",
          text: "Лёгкий ветерок раскачал гамак — вверх-вниз, вверх-вниз — и Ворчун сладко уснул." }
      ],
      traps: {
        sound: "Слишком громко! Ворчун подскочил и заворчал на всю берлогу.",
        shake: "Всё затряслось — Ворчун проснулся окончательно.",
        glow: "Стало светлее: Ворчун накрылся лапами, но спать не стал.",
        cold: "Ворчун замёрз и свернулся в клубок, но сон не пришёл.",
        jump: "Что-то скачет по берлоге: «Ну сколько можно!» — ворчит Мишка.",
        big: "Изобретение заняло полберлоги. Ворчуну стало тесно и ещё беспокойнее.",
        pull: "Изобретение притянуло к Ворчуну все шишки с пола. Лежать неудобно.",
        warm: "Стало жарко. Ворчун сбросил одеяло."
      }
    },
    {
      id: "mole", icon: "⛏️", name: "Крот Тихон", place: "Мокрая нора", clears: "puddle",
      sky: "linear-gradient(#a9b9c9, #d4dfe8 60%, #c7d6c0)",
      lock: "bucket",
      intro: "Тихон копал новый коридор, а наверху зарядил дождь. Вода течёт в нору, и спальня уже по щиколотку. Тихон стоит в каске и не знает, с чего начать.",
      routes: [
        { id: "bail", need: ["catch", "big"], title: "Вычерпать",
          teaser: "Воды много, но её можно переложить в другое место.",
          text: "Огромный черпак за пару взмахов вычерпал воду и выплеснул её на грядки." },
        { id: "sponge", need: ["soak", "soft"], title: "Впитать",
          teaser: "Некоторые вещи вбирают воду, как будто так и задумано.",
          text: "Мягкая губка впитала лужу, а потом её выжали на улице." },
        { id: "dry", need: ["wind", "warm"], title: "Высушить",
          teaser: "Сырость не любит тёплых сквозняков.",
          text: "Тёплый поток прошёлся по норе — вода испарилась, пол блестит." },
        { id: "boat", need: ["float", "soft"], title: "Плавучая кровать",
          teaser: "А может, пусть вода остаётся — а Тихон будет сверху?",
          text: "Тихон забрался на мягкий плавучий матрас и поплыл по затопленной спальне, как капитан.",
          flaw: { text: "Только матрас всё время плывёт в стену и бьётся: бум-бум.", fix: ["sticky", "pull"],
            fixed: "А матрас держался на месте, как привязанный, и Тихон спокойно отдыхал." } },
        { id: "freeze", need: ["cold", "catch"], title: "Заморозить и вынести",
          teaser: "Воду трудно носить. А лёд?",
          text: "Вода в ёмкости превратилась в ледяные кубики, и Тихон вынес их наверх, как коробку конфет." },
        { id: "roof", need: ["cover", "big"], title: "Остановить дождь",
          teaser: "Можно не убирать воду, а не пускать новую.",
          text: "Над входом раскрылась огромная крыша, и дождь пошёл мимо норы.",
          flaw: { text: "Но порыв ветра выкрутил её — крыша улетела вместе с шапкой Тихона.", fix: ["sticky"],
            fixed: "А вот приклеенную крышу ветер не сдвинул — даже каска осталась на месте." } }
      ],
      traps: {
        shake: "Нора затряслась, с потолка посыпалась земля — воды стало даже больше.",
        water: "Тихон добавил воды. Ему не помогло: ночевать в луже он не любит.",
        sound: "Эхо бегало по норе, а вода никуда не ушла.",
        glow: "Теперь воду хорошо видно. Но она всё ещё здесь.",
        jump: "Тихон подпрыгнул — и плюхнулся в лужу. Брызги до потолка.",
        cold: "Часть воды замёрзла, но кубики остались в норе — вынести их нечем.",
        pull: "Магнит нашёл в норе три гвоздя и каску. Воду не нашёл.",
        high: "Изобретение выросло до потолка — воды в норе от этого не убавилось."
      }
    }
  ];

  // 3D-картинки (рендер из Blender: tools/render_island_assets.py). s — ширина в «em» сцены, d — глубина для параллакса.
  const ART = {
    hedgehog: { res: "res_hedgehog", ground: "ground_hill", scene: [
      { img: "prop_tree", x: 54, y: 0, s: 11.5, id: "tree", d: 5 },
      { img: "prop_apple", x: 63, y: 14, s: 2.8, id: "goal", d: 9 },
      { img: "res_hedgehog", x: 10, y: 46, s: 7.5, id: "hero", d: 12 }
    ] },
    snowman: { res: "res_snowman", ground: "ground_beach", scene: [
      { img: "prop_sun", x: 72, y: 3, s: 4.6, id: "sun", d: 5 },
      { img: "res_snowman", x: 34, y: 30, s: 7.2, id: "hero", d: 12 },
      { e: "💧", x: 52, y: 80, s: 1.6, id: "drip", d: 14 }
    ] },
    seal: { res: "res_seal", ground: "ground_pier", groundCss: { left: "-14%", width: "66%", bottom: "-8%" }, scene: [
      { e: "", x: 0, y: 8, s: 1, id: "fog", d: 3 },
      { img: "prop_boat_red", x: 62, y: 42, s: 4.6, id: "goal", d: 8 },
      { img: "prop_boat_yellow", x: 82, y: 56, s: 3.8, id: "goal2", d: 10 },
      { img: "res_seal", x: 4, y: 44, s: 7.5, id: "hero", d: 12 }
    ] },
    penguin: { res: "res_penguin", ground: "ground_floe", groundCss: { left: "-18%", width: "66%", bottom: "-9%" }, scene: [
      { img: "prop_igloo", x: 66, y: 40, s: 7, id: "goal", d: 8 },
      { img: "res_penguin", x: 7, y: 40, s: 5.6, id: "hero", d: 12 }
    ] },
    bear: { res: "res_bear", ground: "ground_hill", groundCss: { filter: "brightness(.6) saturate(.75)" }, scene: [
      { img: "prop_tree", x: 56, y: 4, s: 10, id: "tree", d: 5, css: { filter: "brightness(.62) saturate(.8)" } },
      { img: "prop_moon", x: 76, y: 3, s: 3.4, id: "moon", d: 4 },
      { img: "res_bear", x: 12, y: 42, s: 5.8, id: "hero", d: 12 }
    ] },
    mole: { res: "res_mole", ground: "ground_hill", groundCss: { filter: "saturate(.65) brightness(.88)" }, scene: [
      { img: "prop_cloud", x: 52, y: 0, s: 7.5, id: "cloud", d: 4 },
      { e: "", x: 8, y: 58, s: 1, id: "puddle", d: 4 },
      { img: "res_mole", x: 22, y: 42, s: 6.4, id: "hero", d: 12 }
    ] }
  };
  RESIDENTS.forEach((r) => Object.assign(r, ART[r.id]));
  // картинка карточки; если файла нет — показываем эмодзи
  function pic(kind, item, cls) {
    return `<img class="${cls || ""}" src="assets/3d/${kind}_${item.id}.png" alt="" draggable="false" onerror="this.outerHTML='${item.icon}'">`;
  }

  const LEVELS = {
    spark: { name: "Искорка", age: "примерно 7–9 лет", need: 2,
      desc: "Подсказки-загадки, а при «почти получилось» видно, какого свойства не хватает, и подходящие карточки подсвечиваются." },
    master: { name: "Мастер", age: "примерно 10–12 лет", need: 3,
      desc: "Подсказки-загадки есть, но подсветки нет. Чтобы открыть следующего жителя, нужно найти три разных способа." },
    inventor: { name: "Изобретатель", age: "13 лет и старше", need: 3,
      desc: "Самая очевидная карточка у каждого жителя заперта, загадок нет. Каждое открытие нужно назвать и объяснить своими словами." }
  };

  // ---------- Состояние ----------
  const $ = (id) => document.getElementById(id);
  let save = loadSave();
  let current = save.current || "hedgehog";
  let pick = { base: null, mod1: null, mod2: null };
  let improveMode = null; // { routeId } — когда открыт слот улучшения
  let busy = false;

  function loadSave() {
    try {
      const raw = JSON.parse(localStorage.getItem(SAVE_KEY) || "null");
      if (raw && typeof raw === "object" && raw.found) return raw;
    } catch (e) { /* повреждённое сохранение — начнём заново, ничего не удаляя */ }
    return { level: null, current: "hedgehog", found: {}, combos: {} };
  }
  function persist() {
    save.current = current;
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* хранилище недоступно */ }
  }

  const resident = () => RESIDENTS.find((r) => r.id === current);
  const level = () => LEVELS[save.level || "spark"];
  const foundOf = (rid) => save.found[rid] || (save.found[rid] = {});
  const countFound = (rid) => Object.keys(save.found[rid] || {}).length;
  function isUnlocked(idx) {
    // однажды открытое место остаётся открытым, даже если позже выбран более трудный уровень
    const id = RESIDENTS[idx].id;
    save.open = save.open || {};
    if (idx === 0 || save.open[id]) return true;
    const prev = RESIDENTS[idx - 1];
    const ok = isUnlocked(idx - 1) && countFound(prev.id) >= Math.min(level().need, prev.routes.length);
    if (ok) save.open[id] = true;
    return ok;
  }
  function sparks() {
    let n = 0;
    Object.values(save.found).forEach((f) => Object.values(f).forEach((x) => { n += 1 + (x.improved ? 1 : 0); }));
    return n + Object.keys(save.combos).length;
  }
  const lockedCard = () => (save.level === "inventor" ? resident().lock : null);

  // ---------- Изобретение ----------
  function gizmo(p) {
    const base = BASES.find((b) => b.id === p.base);
    if (!base) return null;
    const mods = [p.mod1, p.mod2].map((id) => MODS.find((m) => m.id === id)).filter(Boolean);
    const tags = new Set(base.tags);
    mods.forEach((m) => m.tags.forEach((t) => tags.add(t)));
    mods.forEach((m) => (m.removes || []).forEach((t) => tags.delete(t)));
    const words = mods.slice().reverse().map((m) => m.forms[base.g]);
    const name = [...words, base.name].join(" ");
    return {
      base, mods, tags,
      name: name.charAt(0).toUpperCase() + name.slice(1),
      icons: base.icon + mods.map((m) => m.icon).join(""),
      html: pic("base", base, "g-base") + mods.map((m, i) => pic("mod", m, "g-mod g-mod" + (i + 1))).join(""),
      key: [base.id, ...mods.map((m) => m.id).sort()].join("+")
    };
  }
  const hasAll = (tags, list) => list.every((t) => tags.has(t));
  const hasAny = (tags, list) => list.some((t) => tags.has(t));

  function evaluate(g) {
    const r = resident();
    const matches = r.routes.filter((rt) => hasAll(g.tags, rt.need));
    if (matches.length) {
      const fresh = matches.filter((rt) => !foundOf(r.id)[rt.id]);
      const route = (fresh[0] || matches[0]);
      const perfect = !route.flaw || hasAny(g.tags, route.flaw.fix);
      return { kind: "route", route, perfect, isNew: !foundOf(r.id)[route.id] };
    }
    // «почти»: способ, у которого есть хотя бы одно совпадающее свойство
    let near = null; let best = 0;
    r.routes.forEach((rt) => {
      const have = rt.need.filter((t) => g.tags.has(t)).length;
      if (have > best) { best = have; near = rt; }
    });
    const trapTag = [...g.tags].find((t) => r.traps[t]);
    return { kind: "miss", near, trap: trapTag ? r.traps[trapTag] : null };
  }

  // ---------- Отрисовка ----------
  function renderResidents() {
    $("residents").innerHTML = "";
    RESIDENTS.forEach((r, i) => {
      const open = isUnlocked(i);
      const b = document.createElement("button");
      b.type = "button";
      b.className = "res" + (r.id === current ? " active" : "") + (open ? "" : " locked");
      b.disabled = !open;
      const n = countFound(r.id);
      b.innerHTML = `<span class="res-icon">${open ? `<img src="assets/3d/${r.res}.png" alt="">` : "🔒"}</span><span><b>${open ? r.name : "???"}</b><small>${open ? `${r.place} · ${n}/${r.routes.length}` : `Найди ${level().need} способа у соседа`}</small></span>`;
      b.addEventListener("click", () => { if (busy) return; current = r.id; persist(); resetBench(); renderAll(); });
      $("residents").appendChild(b);
    });
  }

  function renderScene(extraClass) {
    const r = resident();
    const sc = $("scene");
    sc.className = "scene" + (extraClass ? " " + extraClass : "");
    sc.style.background = r.sky;
    sc.innerHTML = "";
    const ground = document.createElement("img");
    ground.className = "ground"; ground.src = `assets/3d/${r.ground}.png`; ground.alt = ""; ground.draggable = false;
    ground.style.setProperty("--d", 4);
    if (r.groundCss) Object.assign(ground.style, r.groundCss);
    sc.appendChild(ground);
    r.scene.forEach((it) => {
      let el;
      if (it.img) {
        el = document.createElement("img");
        el.src = `assets/3d/${it.img}.png`; el.alt = ""; el.draggable = false; el.style.width = it.s + "em";
      } else {
        el = document.createElement("span");
        el.textContent = it.e; el.style.fontSize = it.s + "em";
      }
      el.className = "sprite" + (it.id ? " sp-" + it.id : "");
      if (it.id) el.dataset.id = it.id;
      el.style.left = it.x + "%"; el.style.top = it.y + "%";
      el.style.setProperty("--d", it.d || 8);
      if (it.css) Object.assign(el.style, it.css);
      sc.appendChild(el);
    });
  }

  function say(html) { $("bubble").innerHTML = html; }

  function renderStrip() {
    const r = resident(); const f = foundOf(r.id);
    const showTeasers = save.level !== "inventor";
    $("routes-strip").innerHTML = `<div class="strip-title">Способы помочь: ${countFound(r.id)} из ${r.routes.length}</div>` +
      r.routes.map((rt) => {
        const got = f[rt.id];
        if (got) return `<div class="route got"><b>✅ ${rt.title}</b><small>${esc(got.name)}${got.improved ? " · улучшено ⭐" : rt.flaw ? " · можно улучшить" : ""}</small></div>`;
        return `<div class="route"><b>❔ Неизвестный способ</b>${showTeasers ? `<small>${rt.teaser}</small>` : ""}</div>`;
      }).join("");
  }

  function cardHtml(item, label, kind) {
    const locked = lockedCard() === item.id;
    const tags = item.tags.map((t) => `<i title="${TAGS[t].name}">${TAGS[t].icon} ${TAGS[t].name}</i>`).join("")
      + (item.removes ? item.removes.map((t) => `<i class="minus">без: ${TAGS[t].name}</i>`).join("") : "");
    return `<button type="button" class="card ${kind}${locked ? " locked" : ""}" data-kind="${kind}" data-id="${item.id}" ${locked ? "disabled title=\"На уровне «Изобретатель» эта очевидная карточка заперта\"" : ""}>
      <span class="card-icon">${locked ? "🔒" : pic(kind, item)}</span><span class="card-name">${label}</span><span class="card-tags">${tags}</span></button>`;
  }
  function renderTray() {
    $("bases").innerHTML = BASES.map((b) => cardHtml(b, cap(b.name), "base")).join("");
    $("mods").innerHTML = MODS.map((m) => cardHtml(m, cap(m.forms.m), "mod")).join("");
    document.querySelectorAll(".card").forEach((c) => c.addEventListener("click", () => onCard(c.dataset.kind, c.dataset.id)));
    markSelected();
  }
  function markSelected() {
    document.querySelectorAll(".card").forEach((c) => {
      const id = c.dataset.id;
      c.classList.toggle("selected", id === pick.base || id === pick.mod1 || id === pick.mod2);
    });
  }

  function onCard(kind, id) {
    if (busy) return;
    clearHighlights();
    if (kind === "base") {
      if (improveMode) { flash("Во время улучшения предмет не меняется — добавь чудо-свойство."); return; }
      pick.base = id;
    } else if (improveMode) {
      if (id === pick.mod1) { flash("Это свойство уже есть. Выбери другое."); return; }
      pick.mod2 = id;
    } else {
      pick.mod1 = id;
    }
    renderBench();
  }

  function renderBench() {
    const base = BASES.find((b) => b.id === pick.base);
    const m1 = MODS.find((m) => m.id === pick.mod1);
    const m2 = MODS.find((m) => m.id === pick.mod2);
    setSlot("slot-base", base ? pic("base", base, "slot-img") : "?", base ? cap(base.name) : "");
    setSlot("slot-mod1", m1 ? pic("mod", m1, "slot-img") : "?", m1 ? cap(m1.forms.m) : "");
    setSlot("slot-mod2", m2 ? pic("mod", m2, "slot-img") : "?", m2 ? cap(m2.forms.m) : "");
    const show2 = !!(improveMode || pick.mod2); $("slot-mod2").hidden = !show2; $("plus2").hidden = !show2;
    const g = gizmo(pick);
    if (g && (pick.mod1 || pick.mod2)) {
      $("preview").innerHTML = `<div class="pv-name"><span class="pv-pic">${g.html}</span> ${g.name}</div><div class="pv-tags">${[...g.tags].map((t) => `<i>${TAGS[t].icon} ${TAGS[t].name}</i>`).join("")}</div>`;
    } else {
      $("preview").innerHTML = `<div class="pv-empty">Здесь появится твоё изобретение</div>`;
    }
    $("go-btn").disabled = !(g && pick.mod1) || (improveMode && !pick.mod2);
    $("go-btn").textContent = improveMode ? "Испытать улучшение! 🔧" : "Испытать! 🚀";
    $("bench-hint").textContent = improveMode
      ? "Добавь ещё одно чудо-свойство, чтобы убрать неприятный побочный эффект."
      : "Возьми предмет и добавь ему чудо-свойство. Потом испытай!";
    markSelected();
  }
  function setSlot(id, icon, label) {
    $(id).querySelector(".slot-body").innerHTML = `<span class="slot-icon">${icon}</span>${label ? `<small>${label}</small>` : ""}`;
    $(id).classList.toggle("filled", icon !== "?");
  }
  function flash(msg) { $("bench-hint").textContent = msg; $("bench-hint").classList.remove("flash"); void $("bench-hint").offsetWidth; $("bench-hint").classList.add("flash"); }

  // ---------- Испытание: мир реагирует ----------
  function test() {
    if (busy) return;
    const g = gizmo(pick); if (!g || !pick.mod1) return;
    busy = true; $("go-btn").disabled = true; $("result").hidden = true;
    const firstCombo = !save.combos[g.key];
    if (firstCombo) save.combos[g.key] = { name: g.name, at: Date.now() };

    renderScene();
    const sc = $("scene");
    const gz = document.createElement("span");
    gz.className = "gizmo"; gz.innerHTML = g.html; sc.appendChild(gz);
    reactToTags(g, sc);

    const res = evaluate(g);
    setTimeout(() => {
      if (res.kind === "route") showRoute(g, res, firstCombo);
      else showMiss(g, res, firstCombo);
      persist(); renderResidents(); renderStrip(); updateSparks();
      busy = false; renderBench();
    }, 1500);
  }

  function reactToTags(g, sc) {
    const t = g.tags;
    if (t.has("shake")) sc.classList.add("fx-shake");
    if (t.has("glow")) sc.classList.add("fx-glow");
    if (t.has("cold")) burst(sc, "❄️", 10);
    if (t.has("wind")) burst(sc, "〰️", 6, "wind");
    if (t.has("sound")) burst(sc, "🎵", 6);
    if (t.has("water")) burst(sc, "💧", 8, "rain");
    if (t.has("warm")) burst(sc, "♨️", 4);
    if (t.has("sticky")) burst(sc, "🍯", 3);
    if (t.has("grow") || t.has("big")) sc.querySelector(".gizmo").classList.add("big");
    if (t.has("light_w") || t.has("high")) sc.querySelector(".gizmo").classList.add("up");
    if (t.has("jump")) { const h = sc.querySelector(".sp-hero"); if (h) h.classList.add("hop"); }
  }
  function burstImg(sc, name, n) {
    for (let i = 0; i < n; i++) {
      const p = document.createElement("img");
      p.className = "particle"; p.src = `assets/3d/${name}.png`; p.alt = "";
      p.style.width = (18 + Math.random() * 16) + "px";
      p.style.left = (8 + Math.random() * 84) + "%"; p.style.top = (10 + Math.random() * 55) + "%";
      p.style.animationDelay = (Math.random() * 0.7) + "s";
      sc.appendChild(p);
    }
  }
  function walkHero(sc) {
    const hero = sc.querySelector(".sp-hero"), goal = sc.querySelector(".sp-goal");
    if (!hero || !goal) return;
    const a = hero.getBoundingClientRect(), b = goal.getBoundingClientRect();
    hero.style.setProperty("--dx", (b.left - a.width * 0.35 - a.left) + "px");
    hero.style.setProperty("--dy", (b.bottom - a.bottom - 6) + "px");
    hero.classList.add("walker");
  }
  function deliver(el) {
    const hero = $("scene").querySelector(".sp-hero"); if (!hero) return;
    const a = el.getBoundingClientRect(); const b = hero.getBoundingClientRect();
    el.style.setProperty("--dx", (b.right + 4 - a.left + (el.classList.contains("sp-goal2") ? 40 : 0)) + "px");
    el.style.setProperty("--dy", (b.top + b.height * 0.3 - a.top) + "px");
    el.classList.add("deliver");
  }
  function burst(sc, ch, n, mode) {
    for (let i = 0; i < n; i++) {
      const p = document.createElement("span");
      p.className = "particle" + (mode ? " p-" + mode : "");
      p.textContent = ch;
      p.style.left = (10 + Math.random() * 80) + "%";
      p.style.top = (10 + Math.random() * 60) + "%";
      p.style.animationDelay = (Math.random() * 0.6) + "s";
      sc.appendChild(p);
    }
  }

  function showRoute(g, res, firstCombo) {
    const r = resident(); const rt = res.route; const f = foundOf(r.id);
    const sc = $("scene");
    const wasImproved = f[rt.id] && f[rt.id].improved;
    let story; let mood;
    if (rt.flaw && !res.perfect) { story = `${rt.text} ${rt.flaw.text}`; mood = "flaw"; }
    else if (rt.flaw) { story = `${rt.text} ${rt.flaw.fixed}`; mood = "win"; }
    else { story = rt.text; mood = "win"; }

    // мир показывает результат
    if (mood === "win") {
      sc.classList.add("fx-win");
      if (r.deliver === "hero") walkHero(sc);
      else if (r.deliver) sc.querySelectorAll(".sp-goal, .sp-goal2").forEach(deliver);
      if (r.clears) sc.querySelectorAll(".sp-" + r.clears).forEach((el) => el.classList.add("gone"));
      if (r.id === "bear") burst(sc, "💤", 6);
      if (r.id === "seal") { const fog = sc.querySelector(".sp-fog"); if (fog) fog.classList.add("gone"); }
      if (r.id === "snowman") { const d = sc.querySelector(".sp-drip"); if (d) d.classList.add("gone"); }
      burstImg(sc, "fx_star", 8);
    } else {
      sc.classList.add("fx-flaw");
      if (r.deliver && r.deliver !== "hero") sc.querySelectorAll(".sp-goal").forEach(deliver);
    }

    const improvedNow = mood === "win" && !!rt.flaw;
    const before = f[rt.id];
    if (!before) f[rt.id] = { name: g.name, combo: g.key, improved: improvedNow, how: "" };
    else if (improvedNow && !before.improved) { before.improved = true; before.name = g.name; }

    let badge = "";
    if (res.isNew) badge = `<span class="badge new">Новый способ! +1 ✨</span>`;
    else if (improvedNow && !wasImproved) badge = `<span class="badge new">Улучшено! +1 ✨</span>`;
    else badge = `<span class="badge">Этот способ уже в альбоме — попробуй найти другой путь</span>`;
    if (improvedNow && res.isNew) badge += `<span class="badge new">Сразу без изъяна! +1 ✨</span>`;
    if (firstCombo) badge += `<span class="badge">Новое изобретение в каталоге +1 ✨</span>`;

    say(`<b>${r.name}:</b> ${mood === "win" ? "Ура! Получилось!" : "Почти здорово… но есть одна беда."}`);

    const needWrite = save.level === "inventor";
    const entry = f[rt.id];
    const canImprove = mood === "flaw";
    $("result").innerHTML = `
      <div class="res-head ${mood}"><span class="res-big">${g.html}</span><div><small>Способ: ${rt.title}</small><h3>${g.name}</h3></div></div>
      <p class="story">${story}</p>
      <div class="badges">${badge}</div>
      ${res.isNew || (improvedNow && !wasImproved) ? `
      <div class="patent">
        <label>Назови своё изобретение<input id="pat-name" maxlength="40" value="${esc(entry.name)}"></label>
        <label>Как оно работает? ${needWrite ? "<em>(обязательно на этом уровне)</em>" : "<em>(можно пропустить)</em>"}<textarea id="pat-how" maxlength="200" placeholder="Например: сначала…, потом…">${esc(entry.how || "")}</textarea></label>
        <button type="button" class="go small" id="pat-save">Записать в альбом 📒</button>
      </div>` : ""}
      <div class="res-actions">
        ${canImprove ? `<button type="button" class="go" id="improve-btn">Улучшить изобретение 🔧</button>` : ""}
        <button type="button" class="ghost" id="next-btn">${canImprove ? "Оставить так и придумать новое" : "Придумать другой способ →"}</button>
      </div>`;
    $("result").hidden = false;
    wireResult(rt.id, needWrite, canImprove);
    improveMode = null;
    checkUnlock();
  }

  function wireResult(routeId, needWrite, canImprove) {
    const ps = $("pat-save");
    if (ps) {
      const upd = () => { ps.disabled = needWrite && $("pat-how").value.trim().length < 10; };
      $("pat-how").addEventListener("input", upd); upd();
      ps.addEventListener("click", () => {
        const e = foundOf(current)[routeId];
        e.name = $("pat-name").value.trim() || e.name;
        e.how = $("pat-how").value.trim();
        persist(); renderStrip();
        ps.textContent = "Записано ✔"; ps.disabled = true;
      });
    }
    if (canImprove) $("improve-btn").addEventListener("click", () => {
      improveMode = { routeId }; pick.mod2 = null; $("result").hidden = true;
      renderBench(); $("slot-mod2").scrollIntoView({ behavior: "smooth", block: "center" });
    });
    $("next-btn").addEventListener("click", () => { resetBench(); $("result").hidden = true; renderScene(); say(introLine()); window.scrollTo({ top: 0, behavior: "smooth" }); });
  }

  function showMiss(g, res, firstCombo) {
    const r = resident(); const sc = $("scene");
    sc.classList.add("fx-miss");
    const lines = [];
    if (res.trap) lines.push(res.trap);
    else lines.push(`Изобретение «${g.name}» сработало по-своему: ${[...g.tags].map((t) => TAGS[t].name).join(", ")}. Но ${r.name.split(" ")[1]} пока без помощи.`);
    let nearHtml = "";
    if (res.near && improveMode) {
      nearHtml = "Улучшение пока не помогло. Попробуй другое свойство или оставь изобретение как есть.";
    } else if (res.near) {
      const have = res.near.need.filter((t) => g.tags.has(t));
      const missing = res.near.need.filter((t) => !g.tags.has(t));
      if (save.level === "spark") {
        nearHtml = `Уже теплее! ${have.map((t) => TAGS[t].icon + " " + TAGS[t].name).join(", ")} — пригодится. Не хватает: <b>${missing.map((t) => TAGS[t].icon + " " + TAGS[t].name).join(", ")}</b>.`;
        highlight(missing);
      } else if (save.level === "master") {
        nearHtml = `В этом что-то есть: ${have.map((t) => TAGS[t].icon + " " + TAGS[t].name).join(", ")} пригодится. Чего-то не хватает…`;
      } else nearHtml = "В этой идее есть зерно. Подумай, что ещё должно уметь изобретение.";
    } else nearHtml = "Совсем мимо — но мир показал, что умеет твоё изобретение. Это тоже открытие!";

    say(`<b>${r.name}:</b> Хм… не то, но интересно!`);
    $("result").innerHTML = `
      <div class="res-head miss"><span class="res-big">${g.html}</span><div><small>Испытание</small><h3>${g.name}</h3></div></div>
      <p class="story">${lines.join(" ")}</p>
      <p class="near">${nearHtml}</p>
      ${firstCombo ? `<div class="badges"><span class="badge">Новое изобретение в каталоге +1 ✨</span></div>` : ""}
      <div class="res-actions">${improveMode ? `<button type="button" class="ghost" id="stop-improve">Оставить как было</button>` : ""}</div>`;
    $("result").hidden = false;
    const si = $("stop-improve");
    if (si) si.addEventListener("click", () => { resetBench(); $("result").hidden = true; renderScene(); say(introLine()); });
    if (improveMode) pick.mod2 = null;
  }

  function highlight(tagList) {
    document.querySelectorAll(".card").forEach((c) => {
      const item = (c.dataset.kind === "base" ? BASES : MODS).find((x) => x.id === c.dataset.id);
      if (!c.disabled && item.tags.some((t) => tagList.includes(t))) c.classList.add("glow");
    });
  }
  function clearHighlights() { document.querySelectorAll(".card.glow").forEach((c) => c.classList.remove("glow")); }

  function checkUnlock() {
    const idx = RESIDENTS.findIndex((r) => r.id === current);
    const next = RESIDENTS[idx + 1];
    if (next && isUnlocked(idx + 1) && !save["seen_" + next.id]) {
      save["seen_" + next.id] = true;
      $("result").insertAdjacentHTML("beforeend", `<div class="unlock">🗺️ На острове открылось новое место: <b>${next.place}</b>! Там ждёт ${next.name}.</div>`);
    }
    const r = resident();
    if (countFound(r.id) === r.routes.length && !save["all_" + r.id]) {
      save["all_" + r.id] = true;
      $("result").insertAdjacentHTML("beforeend", `<div class="unlock">👑 Ты нашёл все способы помочь: ${r.name}! Настоящая гибкость мысли.</div>`);
    }
  }

  // ---------- Прочее ----------
  function introLine() {
    const r = resident();
    const lock = lockedCard();
    const b = BASES.find((x) => x.id === lock); const m = MODS.find((x) => x.id === lock);
    const lockNote = lock ? ` <span class="muted">(Карточка «${cap(b ? b.name : m.forms.m)}» здесь заперта — найди путь похитрее.)</span>` : "";
    return `<b>${r.icon} ${r.name}:</b> ${r.intro}${lockNote}`;
  }
  function resetBench() { pick = { base: null, mod1: null, mod2: null }; improveMode = null; clearHighlights(); renderBench(); }
  function updateSparks() { $("sparks").textContent = "✨ " + sparks(); }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function esc(s) { return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }

  function renderAll() {
    // если выбранный житель ещё закрыт (например, после смены уровня) — вернуться к первому открытому
    const idx = RESIDENTS.findIndex((r) => r.id === current);
    if (idx < 0 || !isUnlocked(idx)) current = RESIDENTS[0].id;
    // убрать из рук запертую карточку
    const lock = lockedCard();
    if (lock && (pick.base === lock || pick.mod1 === lock || pick.mod2 === lock)) resetBench();
    $("level-name").textContent = level().name;
    renderResidents(); renderScene(); say(introLine()); renderStrip(); renderTray(); renderBench(); updateSparks();
    $("result").hidden = true;
  }

  function openLevels() {
    $("levels").innerHTML = Object.entries(LEVELS).map(([id, l]) => `
      <button type="button" class="level ${save.level === id ? "active" : ""}" data-level="${id}">
        <b>${id === "spark" ? "🌟" : id === "master" ? "🛠️" : "🧠"} ${l.name}</b><small>${l.age}</small><span>${l.desc}</span></button>`).join("");
    document.querySelectorAll(".level").forEach((b) => b.addEventListener("click", () => {
      save.level = b.dataset.level; persist(); $("level-overlay").hidden = true; resetBench(); renderAll();
    }));
    $("level-overlay").hidden = false;
  }

  function openAlbum() {
    $("album-body").innerHTML = RESIDENTS.map((r, i) => {
      const f = save.found[r.id] || {};
      const open = isUnlocked(i);
      return `<div class="album-res"><h3>${open ? r.icon + " " + r.name : "🔒 Ещё не открыт"}</h3>${open ? r.routes.map((rt) => {
        const e = f[rt.id];
        return e ? `<div class="album-item"><b>✅ ${rt.title}</b> — ${esc(e.name)}${e.improved ? " ⭐" : ""}${e.how ? `<p>«${esc(e.how)}»</p>` : ""}</div>`
          : `<div class="album-item dim">❔ ещё не найден</div>`;
      }).join("") : ""}</div>`;
    }).join("") + `<p class="muted">Изобретений в каталоге: ${Object.keys(save.combos).length}. Каждое новое сочетание — тоже искра ✨</p>`;
    $("album-overlay").hidden = false;
  }

  // 3D-наклон карточек под курсором
  ["bases", "mods"].forEach((id) => {
    const box = $(id);
    box.addEventListener("pointermove", (e) => {
      const c = e.target.closest(".card"); if (!c || c.disabled) return;
      const r = c.getBoundingClientRect();
      c.style.setProperty("--ry", (((e.clientX - r.left) / r.width - 0.5) * 20) + "deg");
      c.style.setProperty("--rx", (-((e.clientY - r.top) / r.height - 0.5) * 20) + "deg");
    });
    box.addEventListener("pointerout", (e) => {
      const c = e.target.closest(".card"); if (!c) return;
      c.style.removeProperty("--rx"); c.style.removeProperty("--ry");
    });
  });
  // глубина сцены: слои сдвигаются по-разному за курсором
  const scn = $("scene");
  scn.addEventListener("pointermove", (e) => {
    const r = scn.getBoundingClientRect();
    scn.style.setProperty("--px", -((e.clientX - r.left) / r.width - 0.5) * 2);
    scn.style.setProperty("--py", -((e.clientY - r.top) / r.height - 0.5) * 2);
  });
  scn.addEventListener("pointerleave", () => { scn.style.setProperty("--px", 0); scn.style.setProperty("--py", 0); });

  $("go-btn").addEventListener("click", test);
  $("level-btn").addEventListener("click", openLevels);
  $("album-btn").addEventListener("click", openAlbum);
  $("album-close").addEventListener("click", () => { $("album-overlay").hidden = true; });
  document.querySelectorAll(".slot").forEach((s) => s.addEventListener("click", () => {
    if (busy) return;
    const k = s.dataset.slot;
    if (k === "base" && improveMode) return;
    pick[k] = null; renderBench();
  }));
  $("reset-btn").addEventListener("click", () => {
    if (!confirm("Стереть прогресс «Острова чудо-штук»? Данные основного приложения IDEA FORGE не затрагиваются.")) return;
    const lvl = save.level;
    save = { level: lvl, current: "hedgehog", found: {}, combos: {} };
    current = "hedgehog"; persist(); $("album-overlay").hidden = true; resetBench(); renderAll();
  });

  renderAll();
  if (!save.level) openLevels();
})();
