// Хувцас, шинэчлэл бүрийн тайлбар, Roblox маягийн удирдлагын үгс.
/** Дээлийн өнгө: [дээл, эмжээр, бүс] */
export const DEELS = { green: [0x0f5236, 0x111512, 0x111512], red: [0xb3262e, 0xffc63a, 0xffc63a], blue: [0x2458a8, 0xffffff, 0xffc63a], pink: [0xe0709a, 0xffffff, 0x8a3a92], purple: [0x6a3a9a, 0xe8c8ff, 0xffc63a], gold: [0xe0a01e, 0x7a3a12, 0xb3262e], black: [0x24242c, 0x3fd08a, 0x3fd08a], sky: [0x6cc4e8, 0xffffff, 0x2458a8] };
export const HATS = { none: '🙂', toorts: '👒', flower: '🌸', bunny: '🐰', capy: '🍊' };
export const TEXT = {
  mn: {
    jump: 'Үсрэх', horse: 'Морь', wear: 'Хувцас солих', view: 'Харагдац солих', orders: 'Хүмүүс юу хүсэж байна вэ?', done: 'Болсон', deel: 'Дээл', hat: 'Малгай', prize: 'Ялбал',
    hats: { none: 'Малгайгүй', toorts: 'Монгол малгай', flower: 'Цэцгэн титэм', bunny: 'Туулайн чих', capy: 'Капибара малгай' },
    deels: { green: 'Хар ногоон', red: 'Улаан', blue: 'Цэнхэр', pink: 'Ягаан', purple: 'Нил ягаан', gold: 'Алтан шар', black: 'Хар', sky: 'Тэнгэрийн цэнхэр' },
    viewTop: 'Дээрээс харна', viewBack: 'Ард талаас харна', call: 'Морь чинь ирж байна!',
    moves: [['Зүүн тал', 'чирж алхана. Компьютерт W A S D'], ['Баруун тал', 'чирж эргэн тойрноо харна'], ['Үсрэх, Морь', 'товчоор үсэрч, морь унана (Space, E)'], ['Vlog (V)', 'шинэ зүйлийг бичиж дагагч нэмнэ']],
  },
  en: {
    jump: 'Jump', horse: 'Horse', wear: 'Change clothes', view: 'Change view', orders: 'What do people want?', done: 'Done', deel: 'Deel', hat: 'Hat', prize: 'Win',
    hats: { none: 'No hat', toorts: 'Mongolian hat', flower: 'Flower crown', bunny: 'Bunny ears', capy: 'Capybara hat' },
    deels: { green: 'Dark green', red: 'Red', blue: 'Blue', pink: 'Pink', purple: 'Purple', gold: 'Gold', black: 'Black', sky: 'Sky blue' },
    viewTop: 'View from above', viewBack: 'View from behind', call: 'Your horse is coming!',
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
  mn: [{ ...MN, sheep3: 'Илүү их ноос авна', cow: 'Сүү зарна. Худалдан авагч нэмэгдэнэ', cow2: 'Илүү их сүү авна', rack: 'Сүүгээр ааруул хийж, 2 дахин үнэтэй зарна', goat: 'Үнэтэй ноолуур авна', felt: 'Ноосоор эсгий хийж, үнэтэй зарна', mare: 'Гүүний сүүгээр айраг бүлнэ', camel: 'Хамгийн үнэтэй сүү авна', naadam: 'Капибаратай барилдаж, сур харваж мөнгө хожно' },
    { ...MN, sheep3: 'Илүү их аргал авна', tea: 'Мөсөөр сүүтэй цай чанаж зарна', shed: 'Шуурганд малаа оруулж хамгаална', cow: 'Өвсөөр тэжээж сүү авна', knit: 'Ноосоор оймс нэхэж зарна', shagai: 'Өвөөтэй шагай наадаж мөнгө хожно', goat: 'Илүү их аргал авна', horse: 'Илүү их аргал авна', buuz: 'Бууз чимхэж үнэтэй зарна', camel: 'Хамгийн үнэтэй сүү авна', naadam: 'Капибаратай бууз идэх уралдаан хийнэ' }],
  en: [{ ...EN, sheep3: 'Get more wool', cow: 'Sell milk. More customers come', cow2: 'Get more milk', rack: 'Turn milk into aaruul worth twice as much', goat: 'Get valuable cashmere', felt: 'Turn wool into felt and sell it', mare: "Make airag from mare's milk", camel: 'Get the most valuable milk', naadam: 'Wrestle the capybara and shoot arrows for money' },
    { ...EN, sheep3: 'Get more argal', tea: 'Make milk tea from ice and sell it', shed: 'Keep your animals safe in a storm', cow: 'Feed them hay to get milk', knit: 'Knit wool socks and sell them', shagai: 'Play shagai with Grandpa for money', goat: 'Get more argal', horse: 'Get more argal', buuz: 'Make buuz and sell them', camel: 'Get the most valuable milk', naadam: 'Have a buuz eating race with the capybara' }],
};
