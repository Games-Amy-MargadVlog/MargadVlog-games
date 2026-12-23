// Эмээгийн оньсого: 4-7 насныханд зориулсан, хариу нь зураг. Бүгдийг энэ тоглоомд зориулж шинээр бичсэн.
// [монгол, англи, [зөв зураг, буруу, буруу], тайлал, тайлал (англи)]. Зургууд: shared/learn/art.js
export const RIDDLES = [
  ['Зөөлөн цагаан ноостой, «маа» гэж майлдаг. Энэ юу вэ?', 'I have soft white wool and I say "baa". What am I?', ['sheep', 'horse', 'dog'], 'Хонь! Ноосоор нь эсгий, оймс хийдэг.', 'A sheep! We make felt and socks from the wool.'],
  ['Өдөр гэрэлтэж, бүгдийг дулаацуулдаг. Энэ юу вэ?', 'I shine all day and keep everyone warm. What am I?', ['sun', 'cloud', 'flower'], 'Нар! Гэрийн хаалгыг нар луу харуулж барьдаг.', 'The sun! The door of a ger faces the sunny south.'],
  ['Нуруун дээрээ хоёр бөхтэй, урт хүзүүтэй. Энэ юу вэ?', 'I have two humps on my back and a long neck. What am I?', ['camel', 'sheep', 'goat'], 'Тэмээ! Говийн халуун, хүйтнийг сайн даадаг.', 'A camel! Camels live well in the hot and cold Gobi.'],
  ['Дугуй цагаан байшин, эсгий хувцастай. Энэ юу вэ?', 'I am a round white home that wears felt. What am I?', ['ger', 'tree', 'van'], 'Гэр! Буулгаад, өөр газар нүүгээд дахин барьж болдог.', 'A ger! You can take it down, move and build it again.'],
  ['«Хав хав» гэж хуцаж, хотоо хамгаалдаг. Энэ юу вэ?', 'I say "woof" and guard the camp. What am I?', ['dog', 'goat', 'bird'], 'Нохой! Монгол банхар чоноос малаа хамгаалдаг.', 'A dog! The Mongolian bankhar protects the herd from wolves.'],
  ['Урт дэлтэй, салхи шиг хурдан давхидаг. Энэ юу вэ?', 'I have a long mane and run like the wind. What am I?', ['horse', 'sheep', 'fish'], 'Морь! Монгол хүүхдүүд багаасаа морь унадаг.', 'A horse! Mongolian children learn to ride very young.'],
  ['Шөнө гардаг. Заримдаа дугуй, заримдаа завь шиг. Энэ юу вэ?', 'I come out at night, sometimes round, sometimes like a boat. What am I?', ['moon', 'sun', 'apple'], 'Сар! Цагаан сар шинэ сар гарах үеэр болдог.', 'The moon! Mongolian New Year comes with a new moon.'],
  ['Тэнгэрээс чимээгүй бууж, гар дээр хайлдаг. Энэ юу вэ?', 'I fall quietly from the sky and melt in your hand. What am I?', ['snow', 'feather', 'candy'], 'Цас! Цасны ширхэг бүр зургаан талтай.', 'Snow! Every snowflake has six sides.'],
  ['Сахалтай, эвэртэй, хаданд гардаг. Энэ юу вэ?', 'I have a beard and horns and climb rocks. What am I?', ['goat', 'horse', 'dog'], 'Ямаа! Зөөлөн ноолуур ямаанаас гардаг.', 'A goat! Soft cashmere comes from goats.'],
  ['Товчтой, бүстэй. Наадам, Цагаан сараар өмсдөг. Энэ юу вэ?', 'I have buttons and a sash, and you wear me at Naadam. What am I?', ['deel', 'shoe', 'hand'], 'Дээл! Маргадын дээл хар ногоон өнгөтэй.', "A deel! Margad's deel is dark green."],
  ['Гурилан гэрт мах нуугдсан. Жигнээд иддэг. Энэ юу вэ?', 'My house is made of dough and meat hides inside. What am I?', ['buuz', 'egg', 'candy'], 'Бууз! Цагаан сараар бүгдээрээ чимхдэг.', 'Buuz! Families make them together for Lunar New Year.'],
  ['Морин толгойтой, хоёр чавхдастай, дуулдаг. Энэ юу вэ?', 'I have a horse head and two strings, and I sing. What am I?', ['khuur', 'horse', 'bird'], 'Морин хуур! Аялгуу нь морины давхих чимээ шиг сонсогддог.', 'The horse-head fiddle! Its music can sound like galloping horses.'],
  ['Ус хөлдөхөөр би болдог. Дээр минь гулгадаг. Энэ юу вэ?', 'When water freezes it turns into me, and you slide on me. What am I?', ['ice', 'candle', 'flower'], 'Мөс! Өвөл мөс хайлуулж цай чанадаг.', 'Ice! In winter, herders melt it to make tea.'],
  ['Гүүний сүүгээр хийдэг, цагаан, исгэлэн. Энэ юу вэ?', "I am white and sour and made from mare's milk. What am I?", ['airag', 'apple', 'egg'], 'Айраг! Хөхүүрт хийж, олон удаа бүлдэг.', 'Airag! It is stirred many times in a leather bag.'],
  ['Далавчтай, жиргэдэг, үүрэндээ өндөглөдөг. Энэ юу вэ?', 'I have wings, I sing, and I lay eggs in a nest. What am I?', ['bird', 'fish', 'sheep'], 'Шувуу! Хавар дулаан орноос буцаж ирдэг.', 'A bird! Many birds come back in spring.'],
  ['Өдөр нээгдэж, шөнө хаагддаг хоёр цонх. Энэ юу вэ?', 'Two little windows, open all day and closed at night. What are they?', ['eyeball', 'ear', 'hand'], 'Нүд! Унтахдаа нүдээ аньдаг.', 'Eyes! You close them when you sleep.'],
];
/** Зураг бүрийн доорх нэр: [монгол, англи] */
export const NAMES = {
  sheep: ['Хонь', 'Sheep'], horse: ['Морь', 'Horse'], dog: ['Нохой', 'Dog'], goat: ['Ямаа', 'Goat'], camel: ['Тэмээ', 'Camel'], bird: ['Шувуу', 'Bird'], fish: ['Загас', 'Fish'],
  sun: ['Нар', 'Sun'], moon: ['Сар', 'Moon'], cloud: ['Үүл', 'Cloud'], snow: ['Цас', 'Snow'], ice: ['Мөс', 'Ice'], flower: ['Цэцэг', 'Flower'], tree: ['Мод', 'Tree'], feather: ['Өд', 'Feather'],
  ger: ['Гэр', 'Ger'], van: ['Машин', 'Van'], deel: ['Дээл', 'Deel'], shoe: ['Пүүз', 'Shoe'], candle: ['Лаа', 'Candle'], khuur: ['Морин хуур', 'Horse fiddle'],
  buuz: ['Бууз', 'Buuz'], airag: ['Айраг', 'Airag'], egg: ['Өндөг', 'Egg'], candy: ['Чихэр', 'Candy'], apple: ['Алим', 'Apple'], eyeball: ['Нүд', 'Eyes'], ear: ['Чих', 'Ear'], hand: ['Гар', 'Hand'],
};
// Зөв зураг үргэлж нэг газар гарахгүй
const ORDER = [[1, 0, 2], [0, 2, 1], [2, 1, 0], [1, 2, 0], [2, 0, 1], [0, 1, 2]];
export const orderOf = i => ORDER[i % ORDER.length];
export const riddleId = i => `on${String(i + 1).padStart(2, '0')}`;
export const RIDDLE_LINES = RIDDLES.map((r, i) => [riddleId(i), r[0], r[1]]);
