package com.chatapp.controller;

import com.chatapp.model.ChatMessage;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.web.bind.annotation.*;

import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

@RestController
@CrossOrigin(origins = "*")
public class ChatController {

    private final SimpMessagingTemplate messagingTemplate;

    // Stores active rooms: code -> set of usernames
    private final Map<String, Set<String>> activeRooms = new ConcurrentHashMap<>();

    public ChatController(SimpMessagingTemplate messagingTemplate) {
        this.messagingTemplate = messagingTemplate;
    }

    // REST: Create a new room, returns 4-digit code
    @PostMapping("/api/create-room")
    public Map<String, String> createRoom() {
        String code;
        do {
            code = String.format("%04d", new Random().nextInt(10000));
        } while (activeRooms.containsKey(code));

        activeRooms.put(code, ConcurrentHashMap.newKeySet());

        Map<String, String> response = new HashMap<>();
        response.put("code", code);
        return response;
    }

    // REST: Check if a room exists before joining
    @GetMapping("/api/room/{code}")
    public Map<String, Object> checkRoom(@PathVariable String code) {
        Map<String, Object> response = new HashMap<>();
        boolean exists = activeRooms.containsKey(code);
        response.put("exists", exists);
        if (exists) {
            response.put("members", activeRooms.get(code).size());
        }
        return response;
    }

    // WebSocket: Send a chat message
    @MessageMapping("/chat.send")
    public void sendMessage(@Payload ChatMessage message) {
        message.setType("CHAT");
        messagingTemplate.convertAndSend("/topic/room/" + message.getRoomCode(), message);
    }

    // WebSocket: User joins a room
    @MessageMapping("/chat.join")
    public void joinRoom(@Payload ChatMessage message) {
        String code = message.getRoomCode();
        String username = message.getUsername();
        if (code == null || username == null) return;
        if (activeRooms.containsKey(code)) {
            activeRooms.get(code).add(username);
        }
        message.setType("JOIN");
        message.setContent(username + " joined the chat");
        messagingTemplate.convertAndSend("/topic/room/" + code, message);
    }

    // WebSocket: User leaves a room
    @MessageMapping("/chat.leave")
    public void leaveRoom(@Payload ChatMessage message) {
        String code = message.getRoomCode();
        String username = message.getUsername();
        if (code == null || username == null) return;
        if (activeRooms.containsKey(code)) {
            activeRooms.get(code).remove(username);
            if (activeRooms.get(code).isEmpty()) {
                activeRooms.remove(code);
            }
        }
        message.setType("LEAVE");
        message.setContent(username + " left the chat");
        messagingTemplate.convertAndSend("/topic/room/" + code, message);
    }
}
