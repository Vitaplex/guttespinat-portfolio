import re
import time
from pathlib import Path
from watchdog.events import FileSystemEvent, FileSystemEventHandler
from watchdog.observers import Observer

WATCH_FILE = "redirects.txt"
REDIRECTS = {}

class RedirectsHandler(FileSystemEventHandler):
    last_change = 0

    def __init__(self, redirector):
        self.redirector = redirector

    def on_modified(self, event):
        if Path(event.src_path).resolve() != self.redirector.file:
            return

        now = time.monotonic()

        if now - self.last_change < 0.2:
            return

        self.last_change = now

        print("redirect file modified")
        self.redirector.redirects = parse_redirect_file(self.redirector.file)
        print(f"redirect now has {len(self.redirector.redirects)} items")

            
class Redirector:
    def __init__(self):
        self.file = Path(WATCH_FILE).resolve()
        self.redirects = parse_redirect_file(self.file)

        event_handler = RedirectsHandler(self)

        self.observer = Observer()
        self.observer.schedule(
            event_handler,
            str(self.file.parent),
            recursive=False
        )
        self.observer.start()

    def get_redirect(self, path):
        return self.redirects.get(path)


def parse_redirect_file(file):
    redirects = {}
    with open(file, "r") as f:
        for idx, line in enumerate(f):
            if len(parsed_line := re.findall(r"\"([^\"]+)\":\"([^\"]+)\"", line)) == 1 and len(wl := parsed_line[0]) == 2:
                redirects[wl[0]] = wl[1]
            else:
                print(f"Warning: line {idx} of redirect file {file} does not match format \"/source\":\"/target\"")
    return redirects