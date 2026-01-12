import json
import queue
import threading
from time import sleep
import traceback
import websockets
from websockets.sync.client import connect

class MailService(threading.Thread):
    obj = None
    def __init__(self, ws_url="ws://localhost:8765"):
        super().__init__(daemon=True)
        self.ws_url = ws_url
        self.queue = queue.Queue()
        self._stop_flag = False

    def run(self):
        """Main thread loop — runs automatically when you call start()."""
        while not self._stop_flag:
            item = None
            try:
                with connect(self.ws_url) as websocket:
                    websocket.send(json.dumps({"type": "web"}))
                    recv = json.loads(websocket.recv())

                    if recv.get("type") != "hello":
                        print("Unable to connect to websocket server")
                        sleep(5)
                        continue

                    print("Connected to websocket server")

                    while not self._stop_flag:
                        item = self.queue.get(block=True)
                        try:
                            print("Sending mail item over websocket...", item)
                            websocket.send(json.dumps(item))
                            item = None
                        except Exception:
                            self.queue.put(item)
                            item = None
                            raise
            except Exception:
                if item:
                    print("Re-queuing mail item due to send failure:", item)
                    self.queue.put(item)  # Re-queue the item if sending failed
                traceback.print_exc()
                sleep(5)

    def send_mail(self, mail_item):
        """Queue an email to be sent over the websocket connection."""
        self.queue.put(mail_item)

    def stop(self):
        """Signal the thread to stop after current iteration."""
        self._stop_flag = True
        print("MailService stopping...")


class DummyMailService:
    def send_mail(self, mail_item):
        """Mock send_mail method that does nothing."""
        print("DummyMailService received mail item:", mail_item)

mail_service = None
def start_mail_service(testing=False):
    global mail_service
    if testing:
        print("Starting DummyMailService for testing...")
        mail_service = DummyMailService()
    else:
        mail_service = MailService()
        mail_service.start()

