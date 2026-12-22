export class HtmlGame extends HTMLElement {
    constructor() {
        super();
        this.isRunning = false;
        this.lastTime = 0;
    }

    get templateUrl() {
        throw new Error("Getter 'templateUrl' must be implemented by subclass.");
    }

    async connectedCallback() {
        try {
            const response = await fetch(this.templateUrl);
            if (!response.ok) throw new Error(`Failed to fetch ${this.templateUrl}`);

            const html = await response.text();
            this.innerHTML = html;
            this.init();
        } catch (err) {
            console.error("Game load error:", err);
            this.innerHTML = `<div style="color: red;">Failed to load Game</div>`;
        }
    }

    disconnectedCallback() {
        this.cleanup();
    }

    init() {
        throw new Error("Method 'init()' must be implemented.");
    }

    // Optional hook
    cleanup() { }
}
