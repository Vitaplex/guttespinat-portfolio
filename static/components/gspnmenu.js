class GspnMenu extends HTMLElement {
    constructor() {
        super();
        this.open = false;
        this.items =
            [
                { name: "Home", location: "" },
                { name: "In Mind", location: "/inmind" },
                { name: "Photos", location: "/photography" },
                { name: "Contact", location: "/contact" }
            ]
    }

    async connectedCallback() {
        try {
            console.log("gspn menu init")
            const response = await fetch("/static/components/gspnmenu.html");
            if (!response.ok) throw new Error("Gspn menu not found");

            const html = await response.text();
            this.innerHTML = html;

            this.initMenu();

        }
        catch (err) {
            console.error("Navbar load error:", err);
            this.innerHTML = `<div style="color: red;">Failed to load gspnmenu</div>`;
        }
    }

    itemCallback() {
        console.log("window change..")
    }

    initMenu() {
        this.mainMenuObject = document.getElementById("navbar-menu");
        this.mainMenuObject.querySelector("button").addEventListener("mousedown", () => this.toggleMenu());
    }

    toggleMenu() {
        const menuBody = this.mainMenuObject.querySelector("div") ?? document.createElement("div");

        if (this.open) {
            menu.removeChild(menuBody);
            this.open = false;
            return;
        }

        this.mainMenuObject.appendChild(menuBody);
        this.open = true;

        const items = this.items.map(itm => this.createMenuItem(itm));
        
        let rect;
        
        const menuPosition = (rect = this.mainMenuObject.getBoundingClientRect() != null) ? 
        {
            x: rect.left,
            y: rect.top, 
       }
        :null;




        const itemsWithCoordinates = this.getOffsetCoordinates(menuPosition, items);
        console.log(itemsWithCoordinates);
    }

    createMenuItem(item){
        const menuItem = document.createElement("a");
        menuItem.href = item.location;
        menuItem.innerText = item.name;
        menuItem.addEventListener("mouseup", () => menuItem.click());
        return menuItem;
    }

    getOffsetCoordinates(center, items){
        const objects = [];
        const radius = 100;

        for (let i = 0; i < items.length; i++) {
            const angle = (i / items.length) * Math.Pi * 2;
            
            objects.push({
                item: items[i],
                x: center.x + Math.cos(angle) * radius,
                y: center.y + Math.sin(angle) * radius
            })
        }

        return objects;
    }
}
customElements.define("gspn-menu", GspnMenu);
window.addEventListener('popstate', () => GspnMenu.itemCallback());