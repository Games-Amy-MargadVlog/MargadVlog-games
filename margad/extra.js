// Хувцас, шинэчлэл бүрийн тайлбар, Roblox маягийн удирдлагын үгс.
/** Дээлийн өнгө: [дээл, эмжээр, бүс] */
export const DEELS = { green: [0x0d5c38, 0xe4b648, 0xeaa624], red: [0xb3262e, 0xffc63a, 0xffc63a], blue: [0x2458a8, 0xffffff, 0xffc63a], pink: [0xe0709a, 0xffffff, 0x8a3a92], purple: [0x6a3a9a, 0xe8c8ff, 0xffc63a], gold: [0xe0a01e, 0x7a3a12, 0xb3262e], black: [0x24242c, 0x3fd08a, 0x3fd08a], sky: [0x6cc4e8, 0xffffff, 0x2458a8] };
export const HATS = { none: '🙂', toorts: '👒', flower: '🌸', bunny: '🐰', capy: '💙' };
export const TEXT = {
  mn: {
    jump: 'Үсрэх', horse: 'Морь', wear: 'Хувцас солих', view: 'Харагдац солих', orders: 'Хүмүүс юу хүсэж байна вэ?', done: 'Болсон', deel: 'Дээл', hat: 'Малгай', prize: 'Ялбал',
    hats: { none: 'Малгайгүй', toorts: 'Монгол малгай', flower: 'Цэцгэн титэм', bunny: 'Туулайн чих', capy: 'Мими малгай' },
    deels: { green: 'Хар ногоон', red: 'Улаан', blue: 'Цэнхэр', pink: 'Ягаан', purple: 'Нил ягаан', gold: 'Алтан шар', black: 'Хар', sky: 'Тэнгэрийн цэнхэр' },
    viewTop: 'Дээрээс харна', viewBack: 'Ард талаас харна', call: 'Морь чинь ирж байна!', off: 'Мориноосоо буу', offWhy: { grandpa: 'Өвөөгийн асуултад хариулахын тулд', grandma: 'Эмээгийн оньсогыг таахын тулд', snow: 'Цас цэвэрлэхийн тулд', shagai: 'Өвөөтэй шагай наадахын тулд', stage: 'Дэвжээн дээр тоглохын тулд', range: 'Сур харвахын тулд' },
    beast: { sheep: 'хонь', goat: 'ямаа', cow: 'үнээ', horse: 'адуу', camel: 'тэмээ' },
    back: 'Буцааж авах:', backDone: 'Буцаад ирлээ:', backWhy: 'Алдсан малаа эндээс буцааж авна', lost: 'Алдсан мал:', lostWhy: 'Шуурганд төөрсөн малаа амжиж олсонгүй. Гэрийн зүүн урд талын тэмдэг дээр зогсоод буцааж авч болно. Дараагийн шуурганд яараарай!', neighbor: 'Үлдсэн малыг хөрш олж ирлээ!',
    faint: 'Өлсөж ядарсан:', healed: 'Тэнхэрлээ:', takenWhy: 'Удаан өвс аваагүй тул өвөө асрахаар авч явлаа. Гэрийн зүүн урд талын тэмдэг дээр зогсоод буцааж авч болно. Малаа өлсгөж болохгүй шүү!',
    rich: '100 000₮ хүрлээ! Шагнал', richWhy: 'Чи баян малчин боллоо! Одооноос зочид заримдаа хугацаатай том захиалга өгнө. Амжвал 10 000₮ нэмж авна, амжихгүй бол мөнгөнөөс чинь хасна.', big: 'Том захиалга!', late: 'Том захиалга амжсангүй', still: 'Дахиад хэрэгтэй:',
    guest: 'Зочид хүсэж байна:', guests: 'Зочид', guestTake: 'Энд зогсоорой. Зочид өөрсдөө авч, 3 дахин их мөнгө төлнө', guestPay: 'Энд авчирвал 3 дахин их мөнгө төлнө', guestNone: 'Одоо юу ч хүсээгүй байна. Удахгүй захиална',
    from: { tsai: 'Цайны зуухнаас аваарай.', buuz: 'Буузны ширээнээс аваарай.', suu: 'Үнээнээс аваарай.', hoormog: 'Тэмээнээс аваарай.', aaruul: 'Ааруулын тавиураас аваарай.', airag: 'Хөхүүрээс аваарай.' },
    at: { tea: 'Нуурнаас мөс авчрахад сүүтэй цай болно', knit: 'Ноосоо авчрахад оймс болно', buuz: 'Хажуугийн улаан авдраас гурил, мах авчрахад бууз болно', flour: 'Гурил, мах энд бий. Аваад хажуугийн ширээн дээр бууз хийгээрэй', sack: 'Ноос энд бий. Аваад ширээн дээр оймс нэхээрэй', hay: 'Өлссөн малдаа аваачиж өгөөрэй', rack: 'Сүү авчрахад ааруул болно', felt: 'Ноос авчрахад эсгий болно', airag: 'Гүүний сүү авчрахад айраг болно' },
    cart: 'Илүүдэл бараа', cartWhy: 'Хүн хүсээгүй бараагаа энд зогсоод хагас үнээр зарна', cartNo: 'Энэ барааг хүмүүс хүсэж байна. Лангуу дээр тавиарай!',
    moves: [['Зүүн тал', 'чирж алхана. Компьютерт W A S D'], ['Баруун тал', 'чирж эргэн тойрноо харна'], ['Үсрэх, Морь', 'товчоор үсэрч, морь унана (Space, E)'], ['Vlog (V)', 'шинэ зүйлийг бичиж дагагч нэмнэ']],
  },
  en: {
    jump: 'Jump', horse: 'Horse', wear: 'Change clothes', view: 'Change view', orders: 'What do people want?', done: 'Done', deel: 'Deel', hat: 'Hat', prize: 'Win',
    hats: { none: 'No hat', toorts: 'Mongolian hat', flower: 'Flower crown', bunny: 'Bunny ears', capy: 'Mimi hat' },
    deels: { green: 'Dark green', red: 'Red', blue: 'Blue', pink: 'Pink', purple: 'Purple', gold: 'Gold', black: 'Black', sky: 'Sky blue' },
    viewTop: 'View from above', viewBack: 'View from behind', call: 'Your horse is coming!', off: 'Get off the horse', offWhy: { grandpa: "to answer Grandpa's question", grandma: "to guess Grandma's riddle", snow: 'to clear the snow', shagai: 'to play shagai with Grandpa', stage: 'to play on the stage', range: 'to shoot arrows' },
    beast: { sheep: 'sheep', goat: 'goat', cow: 'cow', horse: 'horse', camel: 'camel' },
    back: 'Get back:', backDone: 'Back home:', backWhy: 'Get your lost animal back here', lost: 'Lost animals:', lostWhy: 'You did not find them in time. Stand on the square in front of the ger to get them back. Be quick in the next storm!', neighbor: 'A neighbor found the others!',
    faint: 'Weak from hunger:', healed: 'Strong again:', takenWhy: 'It had no hay for too long, so Grandpa took it away to care for it. Stand on the square in front of the ger to get it back. Remember to feed your animals!',
    rich: 'You reached 100 000₮! Reward', richWhy: 'You are a rich herder now! From time to time guests will place a big order with a timer. Finish in time for an extra 10 000₮. If you are late, you lose some money.', big: 'Big order!', late: 'Too late for the big order', still: 'Still needed:',
    guest: 'Guests want:', guests: 'Guests', guestTake: 'Stand here. The guests take it and pay 3 times more', guestPay: 'Bring it here and they pay 3 times more', guestNone: 'They do not need anything now. They will order soon',
    from: { tsai: 'Get it from the tea stove.', buuz: 'Get it from the buuz table.', suu: 'Get it from the cows.', hoormog: 'Get it from the camel.', aaruul: 'Get it from the aaruul rack.', airag: 'Get it from the airag bag.' },
    at: { tea: 'Bring ice from the lake to make milk tea', knit: 'Bring wool to make socks', buuz: 'Bring flour and meat from the red chest next to it to make buuz', flour: 'Flour and meat are here. Take them to the table next to it to make buuz', sack: 'Wool is here. Take it to the table to knit socks', hay: 'Take it to the hungry animals', rack: 'Bring milk to make aaruul', felt: 'Bring wool to make felt', airag: "Bring mare's milk to make airag" },
    cart: 'Extra goods', cartWhy: 'Stand here to sell things nobody ordered for half price', cartNo: 'People want these. Put them on the shop table!',
    moves: [['Left side', 'drag to walk. On a computer: W A S D'], ['Right side', 'drag to look around'], ['Jump, Horse', 'buttons to jump and ride (Space, E)'], ['Vlog (V)', 'film new things to get followers']],
  },
};
/** Дөрвөлжин дээр ойртоход гарах тайлбар: авбал юу болох вэ. */
const MN = {
  bag1: 'Нэг удаад илүү их бараа үүрнэ', bag2: 'Маш их бараа үүрнэ', shoes: 'Маргад илүү хурдан гүйнэ',
  newger: 'Худалдан авагчид нэмэгдэнэ! Гэрт зочид бууж, 3 дахин их мөнгө төлнө',
};
const EN = {
  bag1: 'Carry more things at once', bag2: 'Carry a lot more things', shoes: 'Margad runs faster',
  newger: 'More customers come! Guests stay in the ger and pay 3 times more',
};
export const WHY = {
  mn: [{ ...MN, emee: 'Сүү, ааруул, айраг зөөж, лангуун дээр тавьж өгнө', ah: 'Ноос, ноолуур, эсгий зөөж, лангуун дээр тавьж өгнө', sheep3: 'Илүү их ноос авна', cow: 'Сүү зарна. Худалдан авагч нэмэгдэнэ', cow2: 'Илүү их сүү авна', rack: 'Сүүгээр ааруул хийж, 2 дахин үнэтэй зарна', goat: 'Үнэтэй ноолуур авна', felt: 'Ноосоор эсгий хийж, үнэтэй зарна', mare: 'Гүүний сүүгээр айраг бүлнэ', camel: 'Хамгийн үнэтэй сүү авна', naadam: 'Бондоотой барилдаж, сур харваж мөнгө хожно' },
    { ...MN, emee: 'Мөсөөр цай чанаж, бууз чимхэж, лангуун дээр тавьж өгнө', ah: 'Өлссөн малд өвс өгч, оймс нэхэж, аргал зөөж өгнө', sheep3: 'Илүү их аргал авна', tea: 'Мөсөөр сүүтэй цай чанаж зарна', shed: 'Шуурганд малаа оруулж хамгаална', cow: 'Өвсөөр тэжээж сүү авна', knit: 'Ноосоор оймс нэхэж зарна', shagai: 'Өвөөтэй шагай наадаж мөнгө хожно', goat: 'Илүү их аргал авна', horse: 'Илүү их аргал авна', buuz: 'Бууз чимхэж үнэтэй зарна', camel: 'Хамгийн үнэтэй сүү авна', naadam: 'Цоохортой бууз идэх уралдаан хийнэ' }],
  en: [{ ...EN, emee: 'Carries milk, aaruul and airag to the shop table', ah: 'Carries wool, cashmere and felt to the shop table', sheep3: 'Get more wool', cow: 'Sell milk. More customers come', cow2: 'Get more milk', rack: 'Turn milk into aaruul worth twice as much', goat: 'Get valuable cashmere', felt: 'Turn wool into felt and sell it', mare: "Make airag from mare's milk", camel: 'Get the most valuable milk', naadam: 'Wrestle Bondoo and shoot arrows for money' },
    { ...EN, emee: 'Makes tea and buuz and puts them on the shop table', ah: 'Feeds hungry animals, knits socks and carries argal', sheep3: 'Get more argal', tea: 'Make milk tea from ice and sell it', shed: 'Keep your animals safe in a storm', cow: 'Feed them hay to get milk', knit: 'Knit wool socks and sell them', shagai: 'Play shagai with Grandpa for money', goat: 'Get more argal', horse: 'Get more argal', buuz: 'Make buuz and sell them', camel: 'Get the most valuable milk', naadam: 'Have a buuz eating race with Tsoohor' }],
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
