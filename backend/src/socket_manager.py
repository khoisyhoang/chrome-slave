class ExtensionSocket:
    ext = {
        "ws": None,
        "pending": {}
    }
    chat = {
        "ws": None,
        "pending": {}
    }    
    
    def set_extension_socket(self, ex_socket):
        self.ext = {
            "ws": ex_socket,
            "pending": {}
        }
    
    def set_chat_socket(self, chat_socket):
        self.chat = {
            "ws": chat_socket,
            "pending": {}
        }
        
    async def send_to_extension(self, data):
        return await self.ext["ws"].send_json(data)
    
    async def send_to_chat(self, data):
        return await self.chat["ws"].send_json(data)

ws_pool = ExtensionSocket()