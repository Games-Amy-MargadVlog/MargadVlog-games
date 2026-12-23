// Өвөөгийн асуултыг уншиж чаддаггүй хүүхдэд дуугаар хэлнэ: асуулт, дараа нь гурван хариулт дэлгэц дээрх дарааллаараа.
import * as mn from './data.js';
import * as en from './en.js';
import * as winter from './winter.js';

// Зөв хариулт (0) үргэлж нэг газар гарахгүй. Дуу бичлэгтэй таарах ёстой тул дарааллыг бүү өөрчил.
const ORDER = [[1, 0, 2], [2, 1, 0], [0, 2, 1], [1, 2, 0], [0, 1, 2], [2, 0, 1]];
export const orderOf = i => ORDER[i % ORDER.length];
const line = (q, i) => `${q[0]} ${orderOf(i).map(k => `${q[1][k]}.`).join(' ')}`;
const lines = (a, b, w) => a.map((q, i) => [`q_${w ? 'w' : 's'}${i}`, line(q, i), line(b[i], i), w]);
export const QUIZ_LINES = [...lines(mn.QUIZ, en.QUIZ, ''), ...lines(winter.mn.QUIZ, winter.en.QUIZ, 'w')];
