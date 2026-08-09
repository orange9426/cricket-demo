const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

// 静态文件服务
app.use(express.static(path.join(__dirname, 'public')));

// 房间状态存储
const rooms = {};

io.on('connection', (socket) => {
  console.log('玩家连接:', socket.id);

  // 创建/加入房间
  socket.on('joinRoom', (roomId) => {
    // 如果房间不存在，创建它，初始血量 100
    if (!rooms[roomId]) {
      rooms[roomId] = {
        hp: 100,
        players: []
      };
    }

    // 加入房间
    socket.join(roomId);
    rooms[roomId].players.push(socket.id);
    
    console.log(`玩家 ${socket.id} 加入房间 ${roomId}`);
    console.log(`房间 ${roomId} 当前人数: ${rooms[roomId].players.length}`);

    // 告诉玩家加入成功，并发送当前血量
    socket.emit('joined', {
      roomId: roomId,
      hp: rooms[roomId].hp,
      playerCount: rooms[roomId].players.length
    });

    // 广播给房间里其他人：有新玩家加入
    socket.to(roomId).emit('playerJoined', {
      playerCount: rooms[roomId].players.length
    });
  });

  // 加血
  socket.on('heal', (roomId) => {
    if (rooms[roomId]) {
      rooms[roomId].hp = Math.min(100, rooms[roomId].hp + 10);
      // 广播给房间里所有人新的血量
      io.to(roomId).emit('hpUpdate', rooms[roomId].hp);
      console.log(`房间 ${roomId} 加血后血量: ${rooms[roomId].hp}`);
    }
  });

  // 扣血
  socket.on('damage', (roomId) => {
    if (rooms[roomId]) {
      rooms[roomId].hp = Math.max(0, rooms[roomId].hp - 10);
      // 广播给房间里所有人新的血量
      io.to(roomId).emit('hpUpdate', rooms[roomId].hp);
      console.log(`房间 ${roomId} 扣血后血量: ${rooms[roomId].hp}`);
    }
  });

  // 断开连接
  socket.on('disconnect', () => {
    console.log('玩家断开:', socket.id);
    // 从所有房间中移除该玩家
    for (const roomId in rooms) {
      const index = rooms[roomId].players.indexOf(socket.id);
      if (index > -1) {
        rooms[roomId].players.splice(index, 1);
        // 通知房间里其他人
        socket.to(roomId).emit('playerLeft', {
          playerCount: rooms[roomId].players.length
        });
        // 如果房间没人了，删除房间
        if (rooms[roomId].players.length === 0) {
          delete rooms[roomId];
          console.log(`房间 ${roomId} 已清空，已删除`);
        }
        break;
      }
    }
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`服务器运行在端口 ${PORT}`);
  console.log(`访问 http://localhost:${PORT} 体验 Demo`);
});
