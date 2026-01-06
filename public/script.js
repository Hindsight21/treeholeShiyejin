/* 
 * 树洞前端逻辑演示版 
 * 连接了 Node.js 后端。
 */
// 1. 消息数据（动态从后端获取）
let msgData = []; // 会通过 loadMessages() 填充来自 /api/messages 的数据（形状：{id, content, time}）

// 2. 获取DOM元素
const nicknameInput = document.getElementById('nicknameInput');
const msgInput = document.getElementById('msgInput');
const sendBtn = document.getElementById('sendBtn');
const msgList = document.getElementById('msgList');
const charCount = document.getElementById('charCount');

// 3. 渲染函数：把数据变成HTML
function renderMessages() {
    msgList.innerHTML = '';
    // 清空当前列表
    // 遍历数组（新消息在上面，后端已按ID降序返回）
    msgData.forEach(msg => {
        // 创建卡片容器
        const li = document.createElement('li');
        li.className = 'message-card';

        // 创建昵称显示区
        const divNickname = document.createElement('div');
        divNickname.className = 'msg-nickname';
        divNickname.textContent = msg.nickname || '匿名用户';
        divNickname.style.color = '#4a90e2';
        divNickname.style.fontWeight = 'bold';
        divNickname.style.fontSize = '0.9rem';
        divNickname.style.marginBottom = '5px';

        // 安全地处理内容 (防XSS攻击的伏笔)
        // 使用 textContent 而不是 innerHTML
        const divContent = document.createElement('div');
        divContent.className = 'msg-content';
        divContent.textContent = msg.content;

        // 创建点赞区
        const divLike = document.createElement('div');
        divLike.className = 'msg-like';
        divLike.innerHTML = `
            <button class="btn-like" onclick="likeMessage(${msg.id})">👍 <span id="like-${msg.id}">${msg.likes || 0}</span></button>
        `;
        divLike.style.marginTop = '5px';
        divLike.style.marginBottom = '5px';

        // 创建元数据区 (时间 + 删除按钮)
        const divMeta = document.createElement('div');
        divMeta.className = 'msg-meta';
        divMeta.innerHTML = `
            <span class="time">${msg.time}</span>
            <button class="btn-delete" onclick="deleteMessage(${msg.id})">删除</button>
        `;

        // 组装
        li.appendChild(divNickname);
        li.appendChild(divContent);
        li.appendChild(divLike);
        li.appendChild(divMeta);
        msgList.appendChild(li);
    });
}


// 5. 字数统计功能 (提升用户体验的小细节)
msgInput.addEventListener('input', function () {
    const len = this.value.length;
    charCount.textContent = `${len}/200`;
    if (len >= 200) {
        charCount.style.color = 'red';
    } else {
        charCount.style.color = '#888';
    }
});

// 6. 删除功能 (全局函数，以便HTML中的onclick调用)
window.deleteMessage = function (id) {
    if (!confirm("确定要删除这条树洞吗？")) return;
    fetch(`/api/messages/${id}`, { method: 'DELETE' })
        .then(res => {
            if (!res.ok) throw new Error('删除失败');
            return res.json();
        })
        .then(() => {
            // 删除成功后重新从后端加载并渲染
            loadMessages();
        })
        .catch(err => {
            console.error('删除失败', err);
            alert('删除失败，请稍后重试');
        });
};

// 7. 点赞功能 (全局函数，以便HTML中的onclick调用)
window.likeMessage = function (id) {
    fetch('/api/like', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: id })
    })
        .then(res => {
            if (!res.ok) throw new Error('点赞失败');
            return res.json();
        })
        .then(data => {
            // 更新页面上的点赞数
            const likeSpan = document.getElementById(`like-${id}`);
            if (likeSpan) {
                likeSpan.textContent = data.likes;
            }
            // 同时更新本地数据
            const msg = msgData.find(m => m.id === id);
            if (msg) {
                msg.likes = data.likes;
            }
        })
        .catch(err => {
            console.error('点赞失败', err);
            alert('点赞失败，请稍后重试');
        });
};

// --- 初始化 ---
// 页面加载完成后，将通过 loadMessages() 从后端获取并渲染数据

// --- 客户端：通过 HTTP 请求与后端交互（浏览器环境） ---

// 加载留言函数（从后端 /api/messages 获取数据）
function loadMessages() {
    fetch('/api/messages')
        .then(res => res.json())
        .then(data => {
            // 将后端返回的数据映射到 msgData 并使用 renderMessages 保持样式一致
            msgData = data.map(m => ({
                id: m.id,
                content: m.content,
                time: m.time,
                likes: m.likes || 0,
                nickname: m.nickname || '匿名用户'
            }));
            renderMessages();
        }).catch(err => {
            console.error('加载留言失败', err);
        });
}

// 发送留言事件
sendBtn.onclick = () => {
    const nickname = nicknameInput.value.trim() || '匿名用户';
    const content = msgInput.value.trim();

    // 输入校验
    if (!content) {
        alert('请输入留言内容后再发送哦~');
        msgInput.focus(); // 自动聚焦到内容输入框
        return;
    }

    sendBtn.disabled = true;
    fetch('/api/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nickname: nickname, content: content })
    }).then(res => res.json())
        .then(() => {
            nicknameInput.value = '';
            msgInput.value = '';
            charCount.textContent = '0/200';
            loadMessages();
        }).catch(err => console.error('发送失败', err))
        .finally(() => sendBtn.disabled = false);
};

// 页面一打开就加载
loadMessages();

// 返回顶部按钮功能
const backToTopBtn = document.getElementById('backToTop');

// 监听滚动事件，控制按钮显示/隐藏
window.addEventListener('scroll', () => {
    if (window.pageYOffset > 300) {
        backToTopBtn.classList.add('visible');
    } else {
        backToTopBtn.classList.remove('visible');
    }
});

// 点击按钮返回顶部
backToTopBtn.addEventListener('click', () => {
    window.scrollTo({
        top: 0,
        behavior: 'smooth'
    });
});

// 充电按钮功能
// 获取DOM元素
const chargeBtn = document.getElementById('chargeBtn');
const chargeCount = document.getElementById('chargeCount');

// 获取充电次数函数
function loadChargeCount() {
    fetch('/api/charge')
        .then(res => res.json())
        .then(data => {
            if (chargeCount) {
                chargeCount.textContent = `${data.count}人充电`;
            }
        })
        .catch(err => {
            console.error('获取充电次数失败:', err);
        });
}

// 充电按钮点击事件
if (chargeBtn) {
    chargeBtn.addEventListener('click', () => {
        // 禁用按钮防止重复点击
        chargeBtn.disabled = true;

        fetch('/api/charge', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' }
        })
            .then(res => res.json())
            .then(data => {
                // 更新页面上的充电次数
                if (chargeCount) {
                    chargeCount.textContent = `${data.count}人充电`;
                }
                // 显示成功提示
                alert('感谢您的支持！充电成功！');
            })
            .catch(err => {
                console.error('充电失败:', err);
                alert('充电失败，请稍后重试');
            })
            .finally(() => {
                // 恢复按钮状态
                chargeBtn.disabled = false;
            });
    });
}

// 页面加载时获取充电次数
loadChargeCount();

// --- 应用框功能实现 ---
// 获取应用框相关DOM元素
const appSection = document.querySelector('.app-section');
const appTitle = document.querySelector('.app-title');
const appList = document.querySelector('.app-list');

// 切换应用框显示状态
function toggleAppList() {
    appList.classList.toggle('show');
}

// 点击应用标题时切换显示/隐藏
appTitle.addEventListener('click', toggleAppList);

// 点击页面其他区域时隐藏应用框
document.addEventListener('click', (e) => {
    if (!appSection.contains(e.target)) {
        appList.classList.remove('show');
    }
});

// --- 失业金计算器功能实现 ---
// 获取失业金计算器相关DOM元素
const unemploymentCalc = document.getElementById('unemploymentCalc');
const unemploymentModal = document.getElementById('unemploymentModal');
const closeModal = document.querySelector('.close');
const calculateBtn = document.getElementById('calculateBtn');
const result = document.getElementById('result');

// 打开失业金计算器模态框
function openUnemploymentModal() {
    unemploymentModal.style.display = 'block';
    appList.classList.remove('show'); // 关闭应用列表
}

// 关闭失业金计算器模态框
function closeUnemploymentModal() {
    unemploymentModal.style.display = 'none';
    result.classList.remove('show');
}

// 计算领取期限（月数）
function calculateBenefitMonths(totalPaymentYears) {
    // 转换为总月数
    const totalMonths = totalPaymentYears * 12;
    let benefitMonths = 0;

    if (totalPaymentYears < 1) {
        // 缴费不满1年，不符合领取条件
        return 0;
    } else if (totalPaymentYears < 5) {
        // 1年以上、5年以下：每满6个月领1个月，余数满3个月按6个月算
        benefitMonths = Math.floor(totalMonths / 6);
        const remainder = totalMonths % 6;
        if (remainder >= 3) {
            benefitMonths += 1;
        }
        // 最长12个月
        benefitMonths = Math.min(benefitMonths, 12);
    } else if (totalPaymentYears < 10) {
        // 5年以上、10年以下：
        // 5年部分对应10个月（5年 ÷0.5年/月）
        const firstFiveYears = 10;
        // 5年以上部分（月数）
        const aboveFiveYearsMonths = totalMonths - 60;
        // 5年以上部分每满8个月领1个月
        const aboveFiveYearsMonthsBenefit = Math.floor(aboveFiveYearsMonths / 8);

        benefitMonths = firstFiveYears + aboveFiveYearsMonthsBenefit;
        // 最长18个月
        benefitMonths = Math.min(benefitMonths, 18);
    } else {
        // 10年以上：
        // 5年部分10个月 + 5-10年部分6个月（5年 ÷8个月/月≈6）
        const firstFiveYears = 10;
        const fiveToTenYears = 6;
        // 10年以上部分（月数）
        const aboveTenYearsMonths = totalMonths - 120;
        // 10年以上部分每满8个月领1个月
        const aboveTenYearsMonthsBenefit = Math.floor(aboveTenYearsMonths / 8);

        benefitMonths = firstFiveYears + fiveToTenYears + aboveTenYearsMonthsBenefit;
        // 最长24个月
        benefitMonths = Math.min(benefitMonths, 24);
    }

    return benefitMonths;
}

// 失业金计算逻辑（杭州）
function calculateUnemploymentBenefit() {
    // 获取输入值
    const region = document.getElementById('region').value;
    const totalPaymentYears = parseFloat(document.getElementById('totalPaymentYears').value);

    // 验证输入
    if (isNaN(totalPaymentYears) || totalPaymentYears <= 0) {
        showResult('请输入有效的累计缴费年限', 'error');
        return;
    }

    // 杭州2026年标准
    const minimumWage = 2660; // 浙江最低工资第一档
    const benefitRate = 0.9; // 90%
    const monthlyBenefit = minimumWage * benefitRate;

    // 计算领取期限
    const benefitMonths = calculateBenefitMonths(totalPaymentYears);

    if (benefitMonths === 0) {
        showResult('累计缴费不满1年，不符合领取条件', 'error');
        return;
    }

    // 计算总金额
    const totalBenefit = monthlyBenefit * benefitMonths;

    // 显示结果
    showResult(`
        <h4>计算结果</h4>
        <p>地区: 杭州</p>
        <p>累计缴费年限: ${totalPaymentYears.toFixed(1)} 年</p>
        <p>领取期限: ${benefitMonths} 个月</p>
        <p>每月失业金: ${monthlyBenefit.toFixed(2)} 元</p>
        <p>总失业金: ${totalBenefit.toFixed(2)} 元</p>
        <p class="note">注：实际金额以当地社保部门核算为准</p>
        <p class="note">额外福利：领取期间杭州会代缴职工医保，还可享受免费职业培训等服务</p>
    `, 'success');
}

// 显示计算结果
function showResult(content, type) {
    result.innerHTML = content;
    result.className = `result show ${type}`;
}

// 事件监听
// 点击失业金计算器应用项
unemploymentCalc.addEventListener('click', openUnemploymentModal);

// 点击关闭按钮
closeModal.addEventListener('click', closeUnemploymentModal);

// 点击模态框外部区域关闭
window.addEventListener('click', (e) => {
    if (e.target == unemploymentModal) {
        closeUnemploymentModal();
    }
});

// 点击计算按钮
calculateBtn.addEventListener('click', calculateUnemploymentBenefit);

// 按回车键计算
document.addEventListener('keypress', (e) => {
    if (e.key === 'Enter' && unemploymentModal.style.display === 'block') {
        calculateUnemploymentBenefit();
    }
});

// --- 规则表格显示/隐藏功能 ---// 获取规则表格相关DOM元素
const ruleBtn = document.getElementById('ruleBtn');
const ruleTable = document.getElementById('ruleTable');

// 切换规则表格显示/隐藏
function toggleRuleTable() {
    ruleTable.classList.toggle('hidden');
    // 更新按钮文本
    ruleBtn.textContent = ruleTable.classList.contains('hidden') ? '查看领取月数规则' : '隐藏领取月数规则';
}

// 为规则按钮添加点击事件监听
if (ruleBtn) {
    ruleBtn.addEventListener('click', toggleRuleTable);
}
