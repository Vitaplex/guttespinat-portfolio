
export function doFunStuff() {
    // scrambleLetters();
}

function scrambleLetters() {
    const illusory = document.getElementById("illusoryself")?.querySelector("fancy");
    if (!illusory) return;

    const fonts = [
        new FontFace("font-0", "url('/static/media/font/Advercase-Regular.otf')"),
        new FontFace("font-1", "url('/static/media/font/Anallop.ttf')"),
        new FontFace("font-2", "url('/static/media/font/Arista-Pro-Bold-trial.ttf')"),
        new FontFace("font-3", "url('/static/media/font/HelveticaNeue Light.ttf')"),
    ];

    for (const font of fonts) {
        font.load().then((loadedFont) => {
            document.fonts.add(loadedFont);
        });
    }

    const originalText = illusory.textContent;

    illusory.innerHTML = originalText
        .split('')
        .map((char) => (char === ' ' ? ' ' : `<span class="char">${char}</span>`))
        .join('');

    const letters = illusory.querySelectorAll('.char');
    let intervalId;

    illusory.addEventListener('mouseenter', () => {
        clearInterval(intervalId);
        intervalId = setInterval(() => {
            letters.forEach((letter) => {
                const randomFont = fonts[Math.floor(Math.random() * fonts.length)];
                letter.style.fontFamily = `"${randomFont.family}", sans-serif`;
            });
        }, 150);
    });

    illusory.addEventListener('mouseleave', () => {
        clearInterval(intervalId);
        letters.forEach((letter) => (letter.style.fontFamily = ''));
    });
}
