import { HtmlGame } from "../HtmlGame.js";

class WordMatchGameComponent extends HtmlGame {
    constructor() {
        super();
    }

    get templateUrl() {
        return "/static/components/games/wordmatch/wordmatch.html"
    }

    init() {
        console.log("Setting up game...");
        initGame();
    }
}

customElements.define("wordmatch-game", WordMatchGameComponent);

function initGame() {
    const STARTWORD = document.getElementById("start-word");
    const ENDWORD = document.getElementById("end-word");
    const STARTGAME = document.getElementById("start-game");
    const STATUS = document.getElementById("status");

    STARTGAME.disabled = true;
    writeStatus("Set a starting word");

    STARTWORD.addEventListener("input", matchWordLengths);
    ENDWORD.addEventListener("input", matchWordLengths);
    STARTGAME.addEventListener("click", startGame);

    function startGame() {
        const startWord = STARTWORD.value.trim().toUpperCase();
        const endWord = ENDWORD.value.trim().toUpperCase();
        let currentWord = startWord;
        const history = [startWord];

        // Lock setup controls
        STARTWORD.disabled = true;
        ENDWORD.disabled = true;
        STARTGAME.disabled = true;

        // Create or reset the game area dynamically
        let board = document.getElementById("ladder-board");
        if (!board) {
            board = document.createElement("div");
            board.id = "ladder-board";
            STATUS.insertAdjacentElement("afterend", board);
        }

        board.innerHTML = `
    <p>Target: <strong>${endWord}</strong></p>
    <div id="word-history">${startWord}</div>
    <div id="letter-squares" style="display: flex; gap: 8px; margin: 12px 0;"></div>
    <button id="submit-word" type="button" disabled>Submit</button>
    <button id="reset-game" type="button">Reset</button>
  `;

        const SQUARES_CONTAINER = document.getElementById("letter-squares");
        const SUBMIT = document.getElementById("submit-word");
        const RESET = document.getElementById("reset-game");
        const HISTORY = document.getElementById("word-history");

        function renderSquares(word) {
            SQUARES_CONTAINER.innerHTML = "";
            SUBMIT.disabled = true;

            for (let i = 0; i < word.length; i++) {
                const tile = document.createElement("input");
                tile.type = "text";
                tile.maxLength = 1;
                tile.value = word[i];
                tile.dataset.index = i;
                tile.autocomplete = "off";

                // Select letter on click/focus so typing immediately replaces it
                tile.addEventListener("focus", () => {
                    const tiles = Array.from(SQUARES_CONTAINER.children);
                    tiles.forEach((t, idx) => {
                        if (idx !== i) {
                            t.value = currentWord[idx];
                        }
                    });
                    updateTileStyles();
                    tile.select();
                });

                function updateTileStyles() {
                    const tiles = Array.from(SQUARES_CONTAINER.children);
                    let hasChange = false;

                    tiles.forEach((tile, idx) => {
                        const isEdited = tile.value !== currentWord[idx];
                        if (isEdited) hasChange = true;
                        tile.style.borderColor = isEdited ? "#2563eb" : "#555";
                        tile.style.backgroundColor = isEdited ? "#eff6ff" : "#fff";
                    });

                    SUBMIT.disabled = !hasChange;
                }


                tile.addEventListener("input", (e) => {
                    const val = e.target.value.replace(/[^a-zA-Z]/g, "").toUpperCase();
                    // Revert to original letter if cleared or non-alpha
                    e.target.value = val || currentWord[i];
                    e.target.select();
                    updateTileStyles();
                });

                tile.addEventListener("keydown", (e) => {
                    if (e.key === "Enter" && !SUBMIT.disabled) {
                        handleGuess();
                    } else if (e.key === "ArrowRight" && i < word.length - 1) {
                        SQUARES_CONTAINER.children[i + 1].focus();
                    } else if (e.key === "ArrowLeft" && i > 0) {
                        SQUARES_CONTAINER.children[i - 1].focus();
                    }
                });

                SQUARES_CONTAINER.appendChild(tile);
            }
            writeStatus(``);
        }

        function handleGuess() {
            const tiles = Array.from(SQUARES_CONTAINER.children);
            const guess = tiles.map((t) => t.value).join("");

            if (history.includes(guess)) {
                writeStatus("You already used that word!");
                return;
            }

            // Valid move
            currentWord = guess;
            history.push(currentWord);
            HISTORY.innerText = history.join(" → ");

            if (currentWord === endWord) {
                writeStatus(`You won in ${history.length - 1} steps!`);
                tiles.forEach((t) => {
                    t.disabled = true;
                    t.style.borderColor = "#16a34a";
                    t.style.backgroundColor = "#dcfce7";
                });
                SUBMIT.disabled = true;
            } else {
                renderSquares(currentWord);
            }
        }

        SUBMIT.addEventListener("click", handleGuess);

        RESET.addEventListener("click", () => {
            const input = confirm("Reset game?");
            if (!input) return;
            board.remove();
            STARTWORD.disabled = false;
            ENDWORD.disabled = false;
            STARTWORD.value = "";
            ENDWORD.value = "";
            STARTGAME.disabled = true;
            writeStatus("Set a starting word");
        });

        renderSquares(currentWord);
    }

    function matchWordLengths() {
        const startWord = STARTWORD.value.toUpperCase();
        const endWord = ENDWORD.value.toUpperCase();

        if (!startWord || startWord.length == 0)
            writeStatus("Set a starting word");
        else if (!endWord || endWord.length == 0)
            writeStatus("Set a different end word");
        else if (startWord?.length !== endWord?.length)
            writeStatus("Words must be the same length");
        else if (startWord == endWord)
            writeStatus("Words cannot be the same");
        else {
            writeStatus("Ready");
            calculateDifficulty();
            STARTGAME.disabled = false;
        }
    }

    function calculateDifficulty() {
        const startWord = STARTWORD.value.trim().toUpperCase();
        const endWord = ENDWORD.value.trim().toUpperCase();
        if (!startWord || !endWord || startWord.length !== endWord.length) return;

        const hardLetters = new Set(["Q", "Z", "X", "J", "V", "K", "W", "Y"]);
        let differingPositions = 0;
        let hardLetterBonus = 0;

        for (let i = 0; i < startWord.length; i++) {
            if (startWord[i] !== endWord[i]) {
                differingPositions++;
            }
            if (hardLetters.has(startWord[i]) || hardLetters.has(endWord[i])) {
                hardLetterBonus += 2;
            }
        }

        // Score combines minimum steps, word length, and uncommon letter constraints
        const score = differingPositions * startWord.length + hardLetterBonus;

        let label = "Easy";
        if (score >= 25) label = "Hard";
        else if (score >= 12) label = "Medium";

        writeStatus(`Difficulty: ${label} (${score} pts • min ${differingPositions} steps)`);
    }

    function writeStatus(message) {
        STATUS.innerText = message;
    }
}