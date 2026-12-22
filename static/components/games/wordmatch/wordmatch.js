import { HtmlGame } from "../HtmlGame.js";

class WordMatchGameComponent extends HtmlGame {
    get templateUrl() {
        return "/static/components/games/wordmatch/wordmatch.html";
    }

    init() {
        initGame(this);
    }
}

customElements.define("wordmatch-game", WordMatchGameComponent);

const DICTIONARIES = {
    en: { file: "en.csv", wordColumn: 0, alphabet: "abcdefghijklmnopqrstuvwxyz" },
    nob: { file: "nob.tsv", wordColumn: 3, alphabet: "abcdefghijklmnopqrstuvwxyzæøå" }
};
const DIFFICULTY_RANGES = [
    { minimum: 2, maximum: 3, label: "2–3 moves" },
    { minimum: 4, maximum: 5, label: "4–5 moves" },
    { minimum: 6, maximum: 7, label: "6–7 moves" }
];
const MAX_SEARCH_WORDS = 30000;
const MAX_SUGGESTIONS_PER_RANGE = 12;
const MAX_CANDIDATES_PER_RANGE = 200;
const MAX_START_WORD_SUGGESTIONS = 20;
const dictionaryRequests = new Map();

function normalizeWord(word) {
    return word.trim().normalize("NFC").toUpperCase();
}

function wordLetters(word) {
    return Array.from(word);
}

function parseDictionary(text, wordColumn) {
    const wordsByLength = new Map();
    const allWords = [];
    let fieldIndex = 0;
    let recordIndex = 0;
    let fieldValue = "";
    let quoted = false;

    function saveWord() {
        const word = fieldValue.trim().normalize("NFC").toLowerCase();
        fieldValue = "";
        if (recordIndex === 0 || !/^\p{L}+$/u.test(word)) return;

        const length = wordLetters(word).length;
        if (!wordsByLength.has(length)) wordsByLength.set(length, new Set());
        const words = wordsByLength.get(length);
        if (!words.has(word)) {
            words.add(word);
            allWords.push(word);
        }
    }

    for (let i = text.charCodeAt(0) === 0xFEFF ? 1 : 0; i < text.length; i++) {
        const character = text[i];
        if (quoted) {
            if (character === '"') {
                if (text[i + 1] === '"') {
                    if (fieldIndex === wordColumn) fieldValue += '"';
                    i++;
                } else {
                    quoted = false;
                }
            } else if (fieldIndex === wordColumn) {
                fieldValue += character;
            }
        } else if (character === '"') {
            quoted = true;
        } else if (character === ",") {
            if (fieldIndex === wordColumn) saveWord();
            fieldIndex++;
        } else if (character === "\n" || character === "\r") {
            if (fieldIndex === wordColumn) saveWord();
            fieldIndex = 0;
            recordIndex++;
            if (character === "\r" && text[i + 1] === "\n") i++;
        } else if (fieldIndex === wordColumn) {
            fieldValue += character;
        }
    }

    if (fieldIndex === wordColumn) saveWord();
    return { wordsByLength, sortedWords: allWords.sort() };
}

function loadDictionary(language) {
    if (!dictionaryRequests.has(language)) {
        const config = DICTIONARIES[language];
        const url = `/static/components/games/wordmatch/dictionaries/${config.file}`;
        const request = fetch(url)
            .then((response) => {
                if (!response.ok) throw new Error(`Failed to load ${language} dictionary (${response.status})`);
                return response.text();
            })
            .then((text) => ({
                ...parseDictionary(text, config.wordColumn),
                alphabet: config.alphabet
            }))
            .catch((error) => {
                dictionaryRequests.delete(language);
                throw error;
            });
        dictionaryRequests.set(language, request);
    }
    return dictionaryRequests.get(language);
}

function findStartWordSuggestions(prefix, sortedWords) {
    const normalizedPrefix = prefix.toLowerCase();
    function lowerBound(value) {
        let low = 0;
        let high = sortedWords.length;
        while (low < high) {
            const middle = Math.floor((low + high) / 2);
            if (sortedWords[middle] < value) low = middle + 1;
            else high = middle;
        }
        return low;
    }

    const first = lowerBound(normalizedPrefix);
    const end = lowerBound(`${normalizedPrefix}\uFFFF`);
    const exactMatch = sortedWords[first] === normalizedPrefix;
    const suggestions = exactMatch ? [normalizedPrefix.toUpperCase()] : [];
    const availableCount = end - first - (exactMatch ? 1 : 0);
    const count = Math.min(MAX_START_WORD_SUGGESTIONS - suggestions.length, availableCount);

    for (let index = 0; index < count; index++) {
        const offset = count === 1
            ? (exactMatch ? 1 : 0)
            : Math.floor(index * (end - first - 1) / (count - 1));
        const word = sortedWords[first + offset];
        if (word && word.startsWith(normalizedPrefix) && !suggestions.includes(word.toUpperCase())) {
            suggestions.push(word.toUpperCase());
        }
    }

    for (let index = first; index < end && suggestions.length < MAX_START_WORD_SUGGESTIONS; index++) {
        const word = sortedWords[index];
        if (!suggestions.includes(word.toUpperCase())) suggestions.push(word.toUpperCase());
    }
    return suggestions;
}

function findEndWordSuggestions(startWord, words, alphabet) {
    const start = startWord.toLowerCase();
    const visited = new Set([start]);
    const candidatesByRange = DIFFICULTY_RANGES.map(() => new Set());
    let frontier = [start];
    let searchLimitReached = false;

    for (let steps = 1; steps <= DIFFICULTY_RANGES[DIFFICULTY_RANGES.length - 1].maximum && frontier.length; steps++) {
        const nextFrontier = new Set();
        const rangeIndex = DIFFICULTY_RANGES.findIndex(
            (range) => steps >= range.minimum && steps <= range.maximum
        );

        for (const word of frontier) {
            const letters = wordLetters(word);
            for (let position = 0; position < letters.length; position++) {
                const originalLetter = letters[position];
                for (const letter of alphabet) {
                    if (letter === originalLetter) continue;
                    letters[position] = letter;
                    const candidate = letters.join("");
                    if (words.has(candidate) && !visited.has(candidate)) {
                        visited.add(candidate);
                        nextFrontier.add(candidate);
                        if (rangeIndex >= 0 &&
                            candidatesByRange[rangeIndex].size < MAX_CANDIDATES_PER_RANGE) {
                            candidatesByRange[rangeIndex].add(candidate);
                        }
                        if (visited.size >= MAX_SEARCH_WORDS) {
                            searchLimitReached = true;
                            break;
                        }
                    }
                }
                letters[position] = originalLetter;
                if (searchLimitReached) break;
            }
            if (searchLimitReached) break;
        }

        if (searchLimitReached) break;
        frontier = Array.from(nextFrontier);
    }

    const suggestions = candidatesByRange.flatMap((candidates, rangeIndex) => {
        const sortedCandidates = Array.from(candidates).sort();
        const count = Math.min(MAX_SUGGESTIONS_PER_RANGE, sortedCandidates.length);
        return Array.from({ length: count }, (_, index) => {
            const candidateIndex = count === 1
                ? 0
                : Math.floor(index * (sortedCandidates.length - 1) / (count - 1));
            return {
                word: sortedCandidates[candidateIndex].toUpperCase(),
                moveRange: DIFFICULTY_RANGES[rangeIndex].label
            };
        });
    });
    return { suggestions, searchLimitReached };
}

function initGame(root) {
    const STARTWORD = root.querySelector("#start-word");
    const STARTWORD_SUGGESTIONS = root.querySelector("#start-word-suggestions");
    const ENDWORD = root.querySelector("#end-word");
    const ENDWORD_SUGGESTIONS = root.querySelector("#end-word-suggestions");
    const LANGUAGE = root.querySelector("#language");
    const STARTGAME = root.querySelector("#start-game");
    const STATUS = root.querySelector("#status");
    let validationRequest = 0;
    let activeDictionary;

    STARTGAME.disabled = true;
    resetEndWordSuggestions();

    STARTWORD.addEventListener("input", updateSetup);
    ENDWORD.addEventListener("input", () => {
        if (activeDictionary) {
            validateEndWord(normalizeWord(STARTWORD.value), normalizeWord(ENDWORD.value), activeDictionary.words);
        } else {
            updateSetup();
        }
    });
    LANGUAGE.addEventListener("change", updateSetup);
    STARTGAME.addEventListener("click", () => startGame(activeDictionary));
    writeStatus("Enter a starting word");

    async function updateSetup() {
        const request = ++validationRequest;
        const startWord = normalizeWord(STARTWORD.value);
        STARTGAME.disabled = true;
        STARTWORD_SUGGESTIONS.innerHTML = "";
        resetEndWordSuggestions();
        activeDictionary = undefined;

        if (!startWord) {
            writeStatus("Enter a starting word");
            return;
        }
        if (!/^\p{L}+$/u.test(startWord)) {
            writeStatus("Use letters only");
            return;
        }

        writeStatus(`Loading ${LANGUAGE.selectedOptions[0].text} dictionary...`);
        let dictionary;
        try {
            dictionary = await loadDictionary(LANGUAGE.value);
        } catch (error) {
            if (request === validationRequest) {
                console.error("Word Match dictionary error:", error);
                writeStatus("The dictionary could not be loaded. Please try again.");
            }
            return;
        }
        if (request !== validationRequest) return;

        const letters = wordLetters(startWord);
        const startWordSuggestions = findStartWordSuggestions(startWord, dictionary.sortedWords);
        for (const suggestion of startWordSuggestions) {
            const option = document.createElement("option");
            option.value = suggestion;
            STARTWORD_SUGGESTIONS.appendChild(option);
        }

        const words = dictionary.wordsByLength.get(letters.length);
        if (!words || !words.has(startWord.toLowerCase())) {
            writeStatus(startWordSuggestions.length
                ? `Choose a start word suggestion from the ${LANGUAGE.selectedOptions[0].text} dictionary`
                : `No matching start words in the ${LANGUAGE.selectedOptions[0].text} dictionary`);
            return;
        }
        activeDictionary = { words, alphabet: dictionary.alphabet };

        const { suggestions, searchLimitReached } = findEndWordSuggestions(
            startWord,
            words,
            dictionary.alphabet
        );
        for (const suggestion of suggestions) {
            const option = document.createElement("option");
            option.value = suggestion.word;
            option.textContent = `${suggestion.word} (${suggestion.moveRange})`;
            addEndWordSuggestion(option);
        }

        const endWord = normalizeWord(ENDWORD.value);
        if (searchLimitReached && suggestions.length) {
            writeStatus("Some suggestions may be missing because the search limit was reached.");
        }
        validateEndWord(startWord, endWord, words, searchLimitReached);
    }

    function validateEndWord(startWord, endWord, words, searchLimitReached = false) {
        STARTGAME.disabled = true;
        if (!endWord) {
            if (searchLimitReached) {
                writeStatus("Some suggestions may be missing because the search limit was reached.");
            } else {
                writeStatus("Choose an end word suggestion or enter a dictionary word");
            }
            return;
        }
        if (!/^\p{L}+$/u.test(endWord)) {
            writeStatus("Use letters only");
            return;
        }
        if (wordLetters(endWord).length !== wordLetters(startWord).length) {
            writeStatus("Words must be the same length");
            return;
        }
        if (startWord === endWord) {
            writeStatus("Words cannot be the same");
            return;
        }
        if (!words.has(endWord.toLowerCase())) {
            writeStatus(`${endWord} is not in the ${LANGUAGE.selectedOptions[0].text} dictionary`);
            return;
        }

        STARTGAME.disabled = false;
        const searchNote = searchLimitReached ? " (some suggestions may be missing)" : "";
        writeStatus(`Ready${searchNote}`);
    }

    function resetEndWordSuggestions() {
        ENDWORD_SUGGESTIONS.innerHTML = "";
    }

    function addEndWordSuggestion(option) {
        ENDWORD_SUGGESTIONS.appendChild(option);
    }

    function startGame(dictionary) {
        if (!dictionary) return;
        const startWord = normalizeWord(STARTWORD.value);
        const endWord = normalizeWord(ENDWORD.value);
        if (!dictionary.words.has(startWord.toLowerCase()) ||
            !dictionary.words.has(endWord.toLowerCase())) return;

        let currentWord = startWord;
        const history = [startWord];
        STARTWORD.disabled = true;
        ENDWORD.disabled = true;
        LANGUAGE.disabled = true;
        STARTGAME.disabled = true;

        const board = document.createElement("div");
        board.id = "ladder-board";
        const target = document.createElement("p");
        target.textContent = "Target: ";
        const targetWord = document.createElement("strong");
        targetWord.textContent = endWord;
        target.appendChild(targetWord);
        const historyElement = document.createElement("div");
        historyElement.id = "word-history";
        historyElement.textContent = startWord;
        const squaresContainer = document.createElement("div");
        squaresContainer.id = "letter-squares";
        squaresContainer.style.display = "flex";
        squaresContainer.style.gap = "8px";
        squaresContainer.style.margin = "12px 0";
        const submit = document.createElement("button");
        submit.id = "submit-word";
        submit.type = "button";
        submit.disabled = true;
        submit.textContent = "Submit";
        const reset = document.createElement("button");
        reset.id = "reset-game";
        reset.type = "button";
        reset.textContent = "Reset";
        board.append(target, historyElement, squaresContainer, submit, reset);
        STATUS.insertAdjacentElement("afterend", board);

        function renderSquares(word) {
            squaresContainer.innerHTML = "";
            submit.disabled = true;
            const currentLetters = wordLetters(currentWord);

            for (const [index, letter] of wordLetters(word).entries()) {
                const tile = document.createElement("input");
                tile.type = "text";
                tile.maxLength = 1;
                tile.value = letter;
                tile.dataset.index = index;
                tile.autocomplete = "off";

                function updateTileStyles() {
                    const tiles = Array.from(squaresContainer.children);
                    let hasChange = false;
                    tiles.forEach((currentTile, tileIndex) => {
                        const isEdited = currentTile.value !== currentLetters[tileIndex];
                        if (isEdited) hasChange = true;
                        currentTile.style.borderColor = isEdited ? "#2563eb" : "#555";
                        currentTile.style.backgroundColor = isEdited ? "#eff6ff" : "#fff";
                    });
                    submit.disabled = !hasChange;
                }

                tile.addEventListener("focus", () => {
                    const tiles = Array.from(squaresContainer.children);
                    tiles.forEach((currentTile, tileIndex) => {
                        if (tileIndex !== index) currentTile.value = currentLetters[tileIndex];
                    });
                    updateTileStyles();
                    tile.select();
                });
                tile.addEventListener("input", (event) => {
                    const value = event.target.value.normalize("NFC");
                    const typedLetter = wordLetters(value).slice(-1)[0] || "";
                    event.target.value = /^\p{L}$/u.test(typedLetter)
                        ? typedLetter.toUpperCase()
                        : wordLetters(currentWord)[index];
                    event.target.select();
                    updateTileStyles();
                });
                tile.addEventListener("keydown", (event) => {
                    if (event.key === "Enter" && !submit.disabled) {
                        handleGuess();
                    } else if (event.key === "ArrowRight" && index < wordLetters(word).length - 1) {
                        squaresContainer.children[index + 1].focus();
                    } else if (event.key === "ArrowLeft" && index > 0) {
                        squaresContainer.children[index - 1].focus();
                    }
                });
                squaresContainer.appendChild(tile);
            }
        }

        function handleGuess() {
            const tiles = Array.from(squaresContainer.children);
            const guess = tiles.map((tile) => tile.value).join("").normalize("NFC");
            if (!dictionary.words.has(guess.toLowerCase())) {
                writeStatus(`${guess} is not in the ${LANGUAGE.selectedOptions[0].text} dictionary`);
                return;
            }
            if (history.includes(guess)) {
                writeStatus("You already used that word!");
                return;
            }
            const currentLetters = wordLetters(currentWord);
            const guessLetters = wordLetters(guess);
            const changedLetters = currentLetters.reduce(
                (count, letter, index) => count + (letter !== guessLetters[index] ? 1 : 0),
                0
            );
            if (changedLetters !== 1) {
                writeStatus("Change exactly one letter");
                return;
            }

            currentWord = guess;
            history.push(currentWord);
            historyElement.textContent = history.join(" → ");
            if (currentWord === endWord) {
                writeStatus(`You won in ${history.length - 1} steps!`);
                tiles.forEach((tile) => {
                    tile.disabled = true;
                    tile.style.borderColor = "#16a34a";
                    tile.style.backgroundColor = "#dcfce7";
                });
                submit.disabled = true;
            } else {
                renderSquares(currentWord);
            }
        }

        reset.addEventListener("click", () => {
            if (!confirm("Reset game?")) return;
            board.remove();
            STARTWORD.disabled = false;
            ENDWORD.disabled = false;
            LANGUAGE.disabled = false;
            STARTWORD.value = "";
            ENDWORD.value = "";
            STARTWORD_SUGGESTIONS.innerHTML = "";
            resetEndWordSuggestions();
            STARTGAME.disabled = true;
            activeDictionary = undefined;
            writeStatus("Enter a starting word");
        });

        submit.addEventListener("click", handleGuess);
        renderSquares(currentWord);
    }

    function writeStatus(message) {
        STATUS.textContent = message;
    }
}
