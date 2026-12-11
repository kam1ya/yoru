type Listener = (event: unknown) => void;

export class MockWebSocket {
	public readyState: number = WebSocket.OPEN;
	public binaryType: string = "arraybuffer";
	public readonly sent: string[] = [];
	public readonly url: string;

	private readonly listeners: Map<string, Set<Listener>> = new Map();

	public constructor(url: string) {
		this.url = url;
	}

	public addEventListener(type: string, listener: Listener): void {
		let set = this.listeners.get(type);
		if (!set) {
			set = new Set();
			this.listeners.set(type, set);
		}
		set.add(listener);
	}

	public send(data: string): void {
		this.sent.push(data);
	}

	public close(code: number = 1000, reason: string = ""): void {
		this.readyState = WebSocket.CLOSED;
		this.emit("close", { code, reason });
	}

	public receive(payload: unknown): void {
		this.emit("message", { data: JSON.stringify(payload) });
	}

	private emit(type: string, event: unknown): void {
		for (const listener of this.listeners.get(type) ?? []) {
			listener(event);
		}
	}
}
