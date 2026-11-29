export function setup() {
    const musings = document.querySelectorAll("musing");
    console.log(musings);
    if (!musings) return;
    musings.forEach(mus => setupMusing(mus));
}

// Animation resources and setup
const ANIMATION_FRAMERATE = 10;
const ANIMATION_RESOURCES_PATH = "/static/media/paper/";

const PAPER_CRUMBS = [
    "paper01.png",
    "paper02.png",
    "paper03.png",
    "paper04.png",
];

const MUSING_STOP_MOTION_ANIMATION_FRAMES = [
    // "Frame 1"
    (musing) => {
        setImageFrame(musing, musing.dataset.originalImage);
        setTransform(musing.querySelector("img"), "scaleX", 1);
        setTransform(musing.querySelector("img"), "scaleY", 1);
        setTransform(musing, "rotate", Math.floor(Math.random() * 360));
        musing.dataset.open = "false";
    },
    // "Frame 2"
    (musing) => {
        setImageFrame(musing, "paper_open01.png");
        setTransform(musing.querySelector("img"), "scaleX", 1.25);
        setTransform(musing, "rotate", 0)
    },
    // "Frame 3"
    (musing) => {
        setImageFrame(musing, "paper_open02.png");
    },
    // "Frame 4"
    (musing) => {
        setImageFrame(musing, "paper_open03.png");
        setTransform(musing.querySelector("img"), "scaleX", 2);
        setMusingText(musing, "");
    },
    // "Frame 5"
    (musing) => {
        setImageFrame(musing, "paper_open04.png");
        setTransform(musing.querySelector("img"), "scaleX", 1.5);
        musing.dataset.open = "true";
        setMusingText(musing, musing.dataset.text);
    },
];

function setMusingText(musing, text) {
    const p = musing.querySelector("span");
    p.innerText = text;
    musing.appendChild(p);
}

function setupMusing(musing) {
    const text = musing.innerText;
    musing.innerText = "";
    musing.dataset.text = text;

    const randomPaper = getRandomPaper();
    const image = document.createElement("img");
    musing.appendChild(document.createElement("span"));
    musing.dataset.originalImage = randomPaper.at(0);

    image.src = randomPaper.at(1);

    musing.appendChild(image);
    musing.addEventListener("click", () => toggleMusing(musing));
}

function toggleMusing(musing) {
    if (musing.dataset.open === "true")
        closeMusing(musing);
    else
        openMusing(musing);
}

function openMusing(musing) {
    playAnimation(MUSING_STOP_MOTION_ANIMATION_FRAMES, ANIMATION_FRAMERATE, musing);
}

function closeMusing(musing) {
    playAnimation([...MUSING_STOP_MOTION_ANIMATION_FRAMES].reverse(), ANIMATION_FRAMERATE, musing);
}

function setImageFrame(musing, background) {
    musing.querySelector("img").src = `${ANIMATION_RESOURCES_PATH}${background}`
}

function setTransform(el, fnName, value) {
    const regex = new RegExp(`${fnName}\\([^)]+\\)`);
    const replacement = `${fnName}(${value})`;

    el.style.transform = regex.test(el.style.transform)
        ? el.style.transform.replace(regex, replacement)
        : `${el.style.transform} ${replacement}`.trim();
}

async function playAnimation(keyFrames, frameRate, param) {
    const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    const frameDuration = 1000 / frameRate;

    for (const frame of keyFrames) {
        frame(param);
        await sleep(frameDuration);
    }
}

function getRandomPaper() {
    const randomItem = randItem(PAPER_CRUMBS);
    return [randomItem, `${ANIMATION_RESOURCES_PATH}${randomItem}`]
}

function randItem(array) {
    if (!array) return;
    return array.at(Math.floor(Math.random() * array.length))
}