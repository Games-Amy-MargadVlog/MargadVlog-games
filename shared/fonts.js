// 3D самбар дээрх бичиг зурагдахаас өмнө фонт ачаална. Интернэт удаан бол 2 секундээс илүү хүлээхгүй.
await Promise.race([Promise.all(['800 40px Montserrat', '700 40px Rubik'].map(f => document.fonts.load(f, 'АаӨөҮү0'))).catch(() => {}), new Promise(r => setTimeout(r, 2000))]);
