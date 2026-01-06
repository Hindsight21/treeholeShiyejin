const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const app = express();
const port = 3000;

// 开启 JSON 解析中间件（关键！）
app.use(express.json());
app.use(express.static('public'));

// 初始化数据库
const db = new sqlite3.Database('treehole.db');

// 先尝试创建包含所有字段的表
db.run("CREATE TABLE IF NOT EXISTS messages (id INTEGER PRIMARY KEY AUTOINCREMENT, nickname TEXT, content TEXT, time TEXT, likes INTEGER DEFAULT 0)", (err) => {
  if (err) {
    console.error('创建表失败:', err);
  } else {
    // 表创建成功或已存在，尝试添加缺失的字段（如果有）
    // 尝试添加缺失的nickname字段（如果表已存在但没有该字段）
    db.run("ALTER TABLE messages ADD COLUMN nickname TEXT DEFAULT '匿名用户'", (err) => {
      if (err && !err.message.includes('duplicate column name')) {
        console.error('添加nickname字段失败:', err);
      }
    });

    // 尝试添加缺失的likes字段（如果表已存在但没有该字段）
    db.run("ALTER TABLE messages ADD COLUMN likes INTEGER DEFAULT 0", (err) => {
      if (err && !err.message.includes('duplicate column name')) {
        console.error('添加likes字段失败:', err);
      }
    });
  }
});

// 创建充电次数表
db.run("CREATE TABLE IF NOT EXISTS charge (id INTEGER PRIMARY KEY AUTOINCREMENT, count INTEGER DEFAULT 0)", (err) => {
  if (err) {
    console.error('创建充电次数表失败:', err);
  } else {
    // 检查表中是否已有记录，如果没有则初始化一条记录
    db.get("SELECT * FROM charge LIMIT 1", (err, row) => {
      if (err) {
        console.error('查询充电次数失败:', err);
      } else if (!row) {
        // 没有记录，初始化一条
        db.run("INSERT INTO charge (count) VALUES (0)", (err) => {
          if (err) {
            console.error('初始化充电次数失败:', err);
          }
        });
      }
    });
  }
});
// 接口1：获取所有留言
app.get('/api/messages', (req, res) => {

  db.all("SELECT * FROM messages ORDER BY id DESC", (err, rows) => {
    console.log('GET /api/messages/', rows);
    res.json(rows);
  });
});

// 接口2：提交新留言
app.post('/api/messages', (req, res) => {
  const nickname = req.body.nickname || '匿名用户'; // 获取前端发来的 nickname
  const content = req.body.content; // 获取前端发来的 content

  console.log('POST /api/messages/', nickname, content);

  const time = new Date().toLocaleString();

  if (!content) { return res.status(400).json({ error: "内容不能为空" }); }

  const stmt = db.prepare("INSERT INTO messages (nickname, content, time, likes) VALUES (?, ?, ?, 0)");
  stmt.run(nickname, content, time, function (err) {
    // this.lastID 可以拿到新插入数据的ID
    res.json({ id: this.lastID, nickname: nickname, content: content, time: time, likes: 0 });
  });
  stmt.finalize();
});

// 接口3：点赞留言
app.post('/api/like', (req, res) => {
  const id = req.body.id;
  console.log('POST /api/like/', id);

  if (!id) {
    console.error('点赞失败：缺少留言ID');
    return res.status(400).json({ error: "缺少留言ID" });
  }

  // 更新点赞数
  const stmt = db.prepare("UPDATE messages SET likes = likes + 1 WHERE id = ?");
  stmt.run(id, function (err) {
    if (err) {
      console.error('更新点赞数失败:', err);
      return res.status(500).json({ error: '点赞失败' });
    }
    if (this.changes === 0) {
      console.error('点赞失败：未找到ID为', id, '的消息');
      return res.status(404).json({ error: '未找到消息' });
    }

    // 返回更新后的点赞数
    db.get("SELECT likes FROM messages WHERE id = ?", [id], (err, row) => {
      if (err) {
        console.error('获取点赞数失败:', err);
        return res.status(500).json({ error: '获取点赞数失败' });
      }
      console.log('点赞成功，ID:', id, '点赞数:', row.likes);
      res.json({ likes: row.likes });
    });
  });
  stmt.finalize();
});

// 删除留言接口
app.delete('/api/messages/:id', (req, res) => {
  const id = req.params.id;
  console.log('DELETE /api/messages/', id);
  const stmt = db.prepare("DELETE FROM messages WHERE id = ?");
  stmt.run(id, function (err) {
    if (err) {
      return res.status(500).json({ error: '删除失败' });
    }
    if (this.changes === 0) {
      return res.status(404).json({ error: '未找到消息' });
    }
    res.json({ success: true });
  });
  stmt.finalize();
});

// 充电次数相关接口
// 获取充电次数
app.get('/api/charge', (req, res) => {
  db.get("SELECT count FROM charge LIMIT 1", (err, row) => {
    if (err) {
      console.error('获取充电次数失败:', err);
      res.status(500).json({ error: '获取充电次数失败' });
    } else {
      res.json({ count: row ? row.count : 0 });
    }
  });
});

// 增加充电次数
app.post('/api/charge', (req, res) => {
  // 先获取当前次数
  db.get("SELECT * FROM charge LIMIT 1", (err, row) => {
    if (err) {
      console.error('获取充电次数失败:', err);
      res.status(500).json({ error: '充电失败' });
    } else {
      if (!row) {
        // 如果没有记录，创建一条
        const stmt = db.prepare("INSERT INTO charge (count) VALUES (1)");
        stmt.run(function (err) {
          if (err) {
            console.error('初始化充电次数失败:', err);
            res.status(500).json({ error: '充电失败' });
          } else {
            res.json({ count: 1 });
          }
        });
        stmt.finalize();
      } else {
        // 更新次数
        const newCount = row.count + 1;
        const stmt = db.prepare("UPDATE charge SET count = ? WHERE id = ?");
        stmt.run(newCount, row.id, function (err) {
          if (err) {
            console.error('更新充电次数失败:', err);
            res.status(500).json({ error: '充电失败' });
          } else {
            res.json({ count: newCount });
          }
        });
        stmt.finalize();
      }
    }
  });
});

// 客户端页面的 DOM 交互（fetch / 按钮事件）位于 `public/script.js` 中，由浏览器加载并执行。

app.listen(port, () => console.log(`树洞启动: http://localhost:${port}`))
