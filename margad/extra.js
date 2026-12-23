// Хувцас, шинэчлэл бүрийн тайлбар, Roblox маягийн удирдлагын үгс.
/** Дээлийн өнгө: [дээл, эмжээр, бүс] */
export const DEELS = { green: [0x0f5236, 0x111512, 0x111512], red: [0xb3262e, 0xffc63a, 0xffc63a], blue: [0x2458a8, 0xffffff, 0xffc63a], pink: [0xe0709a, 0xffffff, 0x8a3a92], purple: [0x6a3a9a, 0xe8c8ff, 0xffc63a], gold: [0xe0a01e, 0x7a3a12, 0xb3262e], black: [0x24242c, 0x3fd08a, 0x3fd08a], sky: [0x6cc4e8, 0xffffff, 0x2458a8] };
export const HATS = { none: '🙂', toorts: '👒', flower: '🌸', bunny: '🐰', capy: '💙' };
export const TEXT = {
  mn: {
    jump: 'Үсрэх', horse: 'Морь', wear: 'Хувцас солих', view: 'Харагдац солих', orders: 'Хүмүүс юу хүсэж байна вэ?', done: 'Болсон', deel: 'Дээл', hat: 'Малгай', prize: 'Ялбал',
    hats: { none: 'Малгайгүй', toorts: 'Монгол малгай', flower: 'Цэцгэн титэм', bunny: 'Туулайн чих', capy: 'Мими малгай' },
    deels: { green: 'Хар ногоон', red: 'Улаан', blue: 'Цэнхэр', pink: 'Ягаан', purple: 'Нил ягаан', gold: 'Алтан шар', black: 'Хар', sky: 'Тэнгэрийн цэнхэр' },
    viewTop: 'Дээрээс харна', viewBack: 'Ард талаас харна', call: 'Морь чинь ирж байна!', off: 'Мориноосоо буу', offWhy: { grandpa: 'Өвөөгийн асуултад хариулахын тулд', grandma: 'Эмээгийн оньсогыг таахын тулд', snow: 'Цас цэвэрлэхийн тулд', shagai: 'Өвөөтэй шагай наадахын тулд', stage: 'Мимитэй тоглохын тулд', range: 'Сур харвахын тулд' },
    cart: 'Илүүдэл бараа', cartWhy: 'Хүн хүсээгүй бараагаа энд зогсоод хагас үнээр зарна', cartNo: 'Энэ барааг хүмүүс хүсэж байна. Лангуу дээр тавиарай!',
    moves: [['Зүүн тал', 'чирж алхана. Компьютерт W A S D'], ['Баруун тал', 'чирж эргэн тойрноо харна'], ['Үсрэх, Морь', 'товчоор үсэрч, морь унана (Space, E)'], ['Vlog (V)', 'шинэ зүйлийг бичиж дагагч нэмнэ']],
  },
  en: {
    jump: 'Jump', horse: 'Horse', wear: 'Change clothes', view: 'Change view', orders: 'What do people want?', done: 'Done', deel: 'Deel', hat: 'Hat', prize: 'Win',
    hats: { none: 'No hat', toorts: 'Mongolian hat', flower: 'Flower crown', bunny: 'Bunny ears', capy: 'Mimi hat' },
    deels: { green: 'Dark green', red: 'Red', blue: 'Blue', pink: 'Pink', purple: 'Purple', gold: 'Gold', black: 'Black', sky: 'Sky blue' },
    viewTop: 'View from above', viewBack: 'View from behind', call: 'Your horse is coming!', off: 'Get off the horse', offWhy: { grandpa: "to answer Grandpa's question", grandma: "to guess Grandma's riddle", snow: 'to clear the snow', shagai: 'to play shagai with Grandpa', stage: 'to play with Mimi', range: 'to shoot arrows' },
    cart: 'Extra goods', cartWhy: 'Stand here to sell things nobody ordered for half price', cartNo: 'People want these. Put them on the shop table!',
    moves: [['Left side', 'drag to walk. On a computer: W A S D'], ['Right side', 'drag to look around'], ['Jump, Horse', 'buttons to jump and ride (Space, E)'], ['Vlog (V)', 'film new things to get followers']],
  },
};
/** Дөрвөлжин дээр ойртоход гарах тайлбар: авбал юу болох вэ. */
const MN = {
  bag1: 'Нэг удаад илүү их бараа үүрнэ', bag2: 'Маш их бараа үүрнэ', shoes: 'Маргад илүү хурдан гүйнэ', emee: 'Эмээ өөрөө бараа зөөж зарна', ah: 'Ах өөрөө бараа зөөж зарна',
  newger: 'Худалдан авагчид нэмэгдэнэ! Гэрт зочид бууж, 3 дахин их мөнгө төлнө',
};
const EN = {
  bag1: 'Carry more things at once', bag2: 'Carry a lot more things', shoes: 'Margad runs faster', emee: 'Grandma carries and sells things for you', ah: 'Brother carries and sells things for you',
  newger: 'More customers come! Guests stay in the ger and pay 3 times more',
};
export const WHY = {
  mn: [{ ...MN, sheep3: 'Илүү их ноос авна', cow: 'Сүү зарна. Худалдан авагч нэмэгдэнэ', cow2: 'Илүү их сүү авна', rack: 'Сүүгээр ааруул хийж, 2 дахин үнэтэй зарна', goat: 'Үнэтэй ноолуур авна', felt: 'Ноосоор эсгий хийж, үнэтэй зарна', mare: 'Гүүний сүүгээр айраг бүлнэ', camel: 'Хамгийн үнэтэй сүү авна', naadam: 'Мимитэй барилдаж, сур харваж мөнгө хожно' },
    { ...MN, sheep3: 'Илүү их аргал авна', tea: 'Мөсөөр сүүтэй цай чанаж зарна', shed: 'Шуурганд малаа оруулж хамгаална', cow: 'Өвсөөр тэжээж сүү авна', knit: 'Ноосоор оймс нэхэж зарна', shagai: 'Өвөөтэй шагай наадаж мөнгө хожно', goat: 'Илүү их аргал авна', horse: 'Илүү их аргал авна', buuz: 'Бууз чимхэж үнэтэй зарна', camel: 'Хамгийн үнэтэй сүү авна', naadam: 'Мимитэй бууз идэх уралдаан хийнэ' }],
  en: [{ ...EN, sheep3: 'Get more wool', cow: 'Sell milk. More customers come', cow2: 'Get more milk', rack: 'Turn milk into aaruul worth twice as much', goat: 'Get valuable cashmere', felt: 'Turn wool into felt and sell it', mare: "Make airag from mare's milk", camel: 'Get the most valuable milk', naadam: 'Wrestle Mimi and shoot arrows for money' },
    { ...EN, sheep3: 'Get more argal', tea: 'Make milk tea from ice and sell it', shed: 'Keep your animals safe in a storm', cow: 'Feed them hay to get milk', knit: 'Knit wool socks and sell them', shagai: 'Play shagai with Grandpa for money', goat: 'Get more argal', horse: 'Get more argal', buuz: 'Make buuz and sell them', camel: 'Get the most valuable milk', naadam: 'Have a buuz eating race with Mimi' }],
};
/** Найзуудтай тоглох. Нэрийн оронд амьтан сонгоно, дохио нь бэлэн зураг. */
export const WHO = ['🐑', '🐴', '🐫', '🐐', '🐮', '🐶', '🦊', '🐰'], EMOTES = ['👋', '❤️', '😂', '👍', '😮', '🎉', '🆘', '🏇'];
export const FRIENDS = {
  mn: { btn: '👫 Найзуудтай тоглох', who: 'Чи хэн бэ?', create: 'Шинэ өрөө нээх', or: 'эсвэл найзынхаа кодыг бич', join: 'Нэгдэх', back: 'Буцах', code: 'Өрөөний код', share: 'Найздаа илгээх', copied: 'Линк хуулагдлаа!', play: 'Тоглож эхлэх',
    safe: 'Кодоо зөвхөн таньдаг найздаа өгөөрэй. Чат байхгүй, бэлэн зургаар харилцана.', wait: 'Холбогдож байна…', none: 'Ийм өрөө олдсонгүй. Кодоо шалгаарай, найз чинь тоглож байх ёстой.', net: 'Холбогдож чадсангүй. Интернэтээ шалгаад дахин оролдоорой.', full: 'Өрөө дүүрсэн байна (5 хүн).', bad: 'Код 6 тэмдэгттэй. Жишээ нь S7KQ2M', old: 'Хуудсаа хоёулаа шинэчлээд дахин оролдоорой.',
    came: 'Найз чинь ирлээ!', left: 'Найз чинь гарлаа', ended: 'Найз чинь тоглоомоо хаалаа. Хамт тоглосонд баярлалаа!', over: 'Өрөө хаагдлаа', invite: 'Margad Vlog-т хамт тоглоё! Код:', emote: 'Дохио өгөх', quiet: 'Найзыгаа хүлээж байна…' },
  en: { btn: '👫 Play with friends', who: 'Who are you?', create: 'Open a new room', or: "or type your friend's code", join: 'Join', back: 'Back', code: 'Room code', share: 'Send to a friend', copied: 'Link copied!', play: 'Start playing',
    safe: 'Give the code only to friends you know. There is no chat, only ready-made pictures.', wait: 'Connecting…', none: 'No such room. Check the code. Your friend must be playing.', net: 'Could not connect. Check your internet and try again.', full: 'The room is full (5 players).', bad: 'The code has 6 characters, like S7KQ2M', old: 'Both of you: refresh the page and try again.',
    came: 'Your friend is here!', left: 'Your friend left', ended: 'Your friend closed the game. Thanks for playing together!', over: 'The room is closed', invite: "Let's play Margad Vlog together! Code:", emote: 'Send a picture', quiet: 'Waiting for your friend…' },
};
