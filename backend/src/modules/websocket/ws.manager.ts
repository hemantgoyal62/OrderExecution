import type { WebSocket } from "ws";

const clients = new Map<string, WebSocket>();
const activeOrdersClients = new Set<WebSocket>();

export const wsManager = {
    add(orderId: string, socket: WebSocket) {
        clients.set(orderId, socket);
    },
    send(orderId: string, payload: any) {
        const client = clients.get(orderId);
        if (client && client.readyState === client.OPEN) {
            client.send(JSON.stringify(payload));
        }
    },
    remove(orderId: string) {
        clients.delete(orderId);
    },
    // Active orders WebSocket management
    addActiveOrdersClient(socket: WebSocket) {
        activeOrdersClients.add(socket);
    },
    removeActiveOrdersClient(socket: WebSocket) {
        activeOrdersClients.delete(socket);
    },
    broadcastActiveOrders(orders: any[]) {
        const message = JSON.stringify({ type: "active_orders", orders });
        activeOrdersClients.forEach((socket) => {
            if (socket.readyState === socket.OPEN) {
                socket.send(message);
            }
        });
    }
};