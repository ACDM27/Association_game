// 游戏核心类
class AgentNavigationGame {
    constructor() {
        this.canvas = null;
        this.ctx = null;
        this.currentScreen = 'start';
        this.currentLevel = 1;
        this.gameState = 'menu';
        
        // 游戏配置
        this.config = {
            gridSize: 20,
            canvasWidth: 320,
            canvasHeight: 320,
            agent: {
                x: 1,
                y: 1,
                size: 0.8
            },
            target: {
                x: 14,
                y: 14
            }
        };
        
        // 关卡数据
        this.levels = {
            1: {
                name: "基础移动",
                tutorial: "点击方向键移动智能体到达目标点",
                obstacles: [
                    [5, 5], [6, 5], [7, 5],
                    [5, 10], [6, 10], [7, 10],
                    [10, 8], [11, 8], [12, 8]
                ],
                hiddenObstacles: [],
                dynamicObstacles: [],
                knowledge: "智能体通过执行器与环境交互，实现从一个状态到另一个状态的转换。"
            },
            2: {
                name: "感知障碍",
                tutorial: "长按扫描按钮可以发现隐藏的障碍物",
                obstacles: [
                    [3, 3], [4, 3], [5, 3],
                    [8, 6], [9, 6], [10, 6],
                    [12, 10], [13, 10], [14, 10]
                ],
                hiddenObstacles: [
                    [7, 2], [8, 2],
                    [6, 8], [7, 8],
                    [11, 12], [12, 12]
                ],
                dynamicObstacles: [],
                knowledge: "真实智能体通过传感器获取环境数据，这些数据帮助智能体理解周围环境。"
            },
            3: {
                name: "动态决策",
                tutorial: "观察移动的障碍物，预判路径进行决策",
                obstacles: [
                    [2, 2], [3, 2], [4, 2],
                    [10, 5], [11, 5], [12, 5],
                    [6, 12], [7, 12], [8, 12]
                ],
                hiddenObstacles: [
                    [5, 7], [6, 7],
                    [9, 9], [10, 9]
                ],
                dynamicObstacles: [
                    { x: 8, y: 3, dx: 1, dy: 0, range: 3 },
                    { x: 4, y: 8, dx: 0, dy: 1, range: 4 }
                ],
                knowledge: "智能体需要根据环境变化做出实时决策，这是智能体自主性的重要体现。"
            }
        };
        
        // 游戏状态
        this.agent = { ...this.config.agent };
        this.obstacles = [];
        this.hiddenObstacles = [];
        this.dynamicObstacles = [];
        this.revealedObstacles = new Set();
        this.sensorActive = false;
        this.gameWon = false;
        this.moveHistory = [];
        
        // 动画相关
        this.animationFrame = null;
        this.lastTime = 0;
        this.particles = [];
        
        this.init();
    }
    
    init() {
        this.setupCanvas();
        this.setupEventListeners();
        this.showScreen('start');
    }
    
    setupCanvas() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        
        // 设置画布尺寸
        const container = document.querySelector('.game-container');
        const maxWidth = Math.min(window.innerWidth * 0.9, 400);
        const maxHeight = Math.min(window.innerHeight * 0.6, 400);
        const size = Math.min(maxWidth, maxHeight);
        
        this.canvas.width = size;
        this.canvas.height = size;
        this.config.canvasWidth = size;
        this.config.canvasHeight = size;
        this.config.gridSize = size / 16;
    }
    
    setupEventListeners() {
        // 屏幕切换按钮
        document.getElementById('startBtn').addEventListener('click', () => {
            this.showScreen('level');
        });
        
        document.getElementById('backBtn').addEventListener('click', () => {
            this.showScreen('level');
        });
        
        // 关卡选择
        document.querySelectorAll('.level-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                if (!btn.classList.contains('locked')) {
                    const level = parseInt(e.target.closest('.level-btn').dataset.level);
                    this.startLevel(level);
                }
            });
        });
        
        // 方向控制
        document.querySelectorAll('.control-btn[data-direction]').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const direction = e.target.dataset.direction;
                this.moveAgent(direction);
            });
        });
        
        // 传感器按钮
        const sensorBtn = document.getElementById('sensorBtn');
        let sensorTimeout;
        
        sensorBtn.addEventListener('touchstart', (e) => {
            e.preventDefault();
            this.activateSensor();
            sensorTimeout = setTimeout(() => {
                this.deactivateSensor();
            }, 2000);
        });
        
        sensorBtn.addEventListener('touchend', (e) => {
            e.preventDefault();
            clearTimeout(sensorTimeout);
            this.deactivateSensor();
        });
        
        sensorBtn.addEventListener('mousedown', (e) => {
            e.preventDefault();
            this.activateSensor();
            sensorTimeout = setTimeout(() => {
                this.deactivateSensor();
            }, 2000);
        });
        
        sensorBtn.addEventListener('mouseup', (e) => {
            e.preventDefault();
            clearTimeout(sensorTimeout);
            this.deactivateSensor();
        });
        
        // 模态框按钮
        document.getElementById('nextLevelBtn').addEventListener('click', () => {
            this.nextLevel();
        });
        
        document.getElementById('backToLevelsBtn').addEventListener('click', () => {
            this.hideModal();
            this.showScreen('level');
        });
        
        document.getElementById('tutorialOkBtn').addEventListener('click', () => {
            this.hideTutorial();
        });
        
        // 窗口大小变化
        window.addEventListener('resize', () => {
            this.setupCanvas();
            if (this.gameState === 'playing') {
                this.render();
            }
        });
        
        // 防止页面滚动
        document.addEventListener('touchmove', (e) => {
            e.preventDefault();
        }, { passive: false });
        
        // 添加触控反馈
        this.addTouchFeedback();
        
        // 性能优化
        this.optimizePerformance();
    }
    
    addTouchFeedback() {
        // 为所有按钮添加触控反馈
        const buttons = document.querySelectorAll('button, .control-btn');
        
        buttons.forEach(button => {
            button.addEventListener('touchstart', (e) => {
                // 触觉反馈（如果支持）
                if (navigator.vibrate) {
                    navigator.vibrate(50);
                }
                
                // 视觉反馈
                button.style.transform = 'scale(0.95)';
                button.style.transition = 'transform 0.1s ease';
            });
            
            button.addEventListener('touchend', (e) => {
                button.style.transform = 'scale(1)';
            });
            
            button.addEventListener('touchcancel', (e) => {
                button.style.transform = 'scale(1)';
            });
        });
    }
    
    optimizePerformance() {
        // 限制帧率以节省电池
        this.targetFPS = 60;
        this.frameInterval = 1000 / this.targetFPS;
        this.lastFrameTime = 0;
        
        // 预加载和缓存
        this.preloadAssets();
        
        // 内存管理
        this.setupMemoryManagement();
    }
    
    preloadAssets() {
        // 预创建渐变对象以提高性能
        this.gradients = {
            agent: this.createGradient('#2196f3', '#1976d2'),
            target: this.createGradient('#00e676', '#00c853'),
            sensor: this.createGradient('#00bcd4', '#0097a7')
        };
    }
    
    createGradient(color1, color2) {
        if (!this.ctx) return null;
        const gradient = this.ctx.createRadialGradient(0, 0, 0, 0, 0, 20);
        gradient.addColorStop(0, color1);
        gradient.addColorStop(1, color2);
        return gradient;
    }
    
    setupMemoryManagement() {
        // 限制粒子数量
        this.maxParticles = 50;
        
        // 定期清理
        setInterval(() => {
            this.cleanupMemory();
        }, 5000);
    }
    
    cleanupMemory() {
        // 清理过多的粒子
        if (this.particles.length > this.maxParticles) {
            this.particles = this.particles.slice(-this.maxParticles);
        }
        
        // 清理移动历史
        if (this.moveHistory.length > 20) {
            this.moveHistory = this.moveHistory.slice(-20);
        }
    }
    
    showScreen(screenName) {
        document.querySelectorAll('.screen').forEach(screen => {
            screen.classList.remove('active');
        });
        document.getElementById(screenName + 'Screen').classList.add('active');
        this.currentScreen = screenName;
        
        if (screenName === 'game') {
            this.gameState = 'playing';
            this.startGameLoop();
        } else {
            this.gameState = 'menu';
            this.stopGameLoop();
        }
    }
    
    startLevel(level) {
        this.currentLevel = level;
        this.loadLevel(level);
        this.showScreen('game');
        document.getElementById('currentLevel').textContent = `关卡 ${level}`;
        
        // 显示教程
        setTimeout(() => {
            this.showTutorial(this.levels[level].tutorial);
        }, 500);
    }
    
    loadLevel(level) {
        const levelData = this.levels[level];
        
        // 重置智能体位置
        this.agent = { ...this.config.agent };
        
        // 加载障碍物
        this.obstacles = [...levelData.obstacles];
        this.hiddenObstacles = [...levelData.hiddenObstacles];
        this.dynamicObstacles = levelData.dynamicObstacles.map(obs => ({
            ...obs,
            originalX: obs.x,
            originalY: obs.y,
            direction: 1
        }));
        
        // 重置状态
        this.revealedObstacles.clear();
        this.sensorActive = false;
        this.gameWon = false;
        this.moveHistory = [];
        this.particles = [];
    }
    
    moveAgent(direction) {
        if (this.gameWon) return;
        
        let newX = this.agent.x;
        let newY = this.agent.y;
        
        switch (direction) {
            case 'up': newY--; break;
            case 'down': newY++; break;
            case 'left': newX--; break;
            case 'right': newX++; break;
        }
        
        // 边界检查
        if (newX < 0 || newX >= 16 || newY < 0 || newY >= 16) {
            this.showCollisionEffect();
            return;
        }
        
        // 碰撞检查
        if (this.checkCollision(newX, newY)) {
            this.showCollisionEffect();
            return;
        }
        
        // 移动智能体
        this.agent.x = newX;
        this.agent.y = newY;
        this.moveHistory.push({ x: newX, y: newY });
        
        // 添加移动粒子效果
        this.addMoveParticles(newX, newY);
        
        // 检查胜利条件
        if (newX === this.config.target.x && newY === this.config.target.y) {
            this.gameWon = true;
            setTimeout(() => {
                this.showSuccessModal();
            }, 500);
        }
    }
    
    checkCollision(x, y) {
        // 检查静态障碍物
        for (let obstacle of this.obstacles) {
            if (obstacle[0] === x && obstacle[1] === y) {
                return true;
            }
        }
        
        // 检查已发现的隐藏障碍物
        for (let obstacle of this.hiddenObstacles) {
            if (obstacle[0] === x && obstacle[1] === y && 
                this.revealedObstacles.has(`${x},${y}`)) {
                return true;
            }
        }
        
        // 检查动态障碍物
        for (let obstacle of this.dynamicObstacles) {
            if (Math.floor(obstacle.x) === x && Math.floor(obstacle.y) === y) {
                return true;
            }
        }
        
        return false;
    }
    
    activateSensor() {
        this.sensorActive = true;
        document.getElementById('sensorBtn').classList.add('scanning');
        document.querySelector('.sensor-indicator').classList.add('active');
        
        // 扫描周围区域
        this.scanArea();
        
        // 添加扫描粒子效果
        this.addScanParticles();
    }
    
    deactivateSensor() {
        this.sensorActive = false;
        document.getElementById('sensorBtn').classList.remove('scanning');
        document.querySelector('.sensor-indicator').classList.remove('active');
    }
    
    scanArea() {
        const scanRange = 2;
        for (let dx = -scanRange; dx <= scanRange; dx++) {
            for (let dy = -scanRange; dy <= scanRange; dy++) {
                const x = this.agent.x + dx;
                const y = this.agent.y + dy;
                
                // 检查是否在扫描范围内
                if (Math.abs(dx) + Math.abs(dy) <= scanRange) {
                    for (let obstacle of this.hiddenObstacles) {
                        if (obstacle[0] === x && obstacle[1] === y) {
                            this.revealedObstacles.add(`${x},${y}`);
                        }
                    }
                }
            }
        }
    }
    
    updateDynamicObstacles(deltaTime) {
        for (let obstacle of this.dynamicObstacles) {
            // 更新位置
            obstacle.x += obstacle.dx * obstacle.direction * deltaTime * 0.001;
            obstacle.y += obstacle.dy * obstacle.direction * deltaTime * 0.001;
            
            // 边界反弹
            if (obstacle.dx !== 0) {
                if (obstacle.x <= obstacle.originalX - obstacle.range || 
                    obstacle.x >= obstacle.originalX + obstacle.range) {
                    obstacle.direction *= -1;
                }
            }
            
            if (obstacle.dy !== 0) {
                if (obstacle.y <= obstacle.originalY - obstacle.range || 
                    obstacle.y >= obstacle.originalY + obstacle.range) {
                    obstacle.direction *= -1;
                }
            }
        }
    }
    
    addMoveParticles(x, y) {
        for (let i = 0; i < 5; i++) {
            this.particles.push({
                x: x * this.config.gridSize + this.config.gridSize / 2,
                y: y * this.config.gridSize + this.config.gridSize / 2,
                vx: (Math.random() - 0.5) * 2,
                vy: (Math.random() - 0.5) * 2,
                life: 1,
                decay: 0.02,
                color: '#64b5f6'
            });
        }
    }
    
    addScanParticles() {
        const centerX = this.agent.x * this.config.gridSize + this.config.gridSize / 2;
        const centerY = this.agent.y * this.config.gridSize + this.config.gridSize / 2;
        
        for (let i = 0; i < 20; i++) {
            const angle = (i / 20) * Math.PI * 2;
            const radius = this.config.gridSize * 2;
            this.particles.push({
                x: centerX + Math.cos(angle) * radius,
                y: centerY + Math.sin(angle) * radius,
                vx: Math.cos(angle) * 0.5,
                vy: Math.sin(angle) * 0.5,
                life: 1,
                decay: 0.015,
                color: '#00e676'
            });
        }
    }
    
    updateParticles(deltaTime) {
        this.particles = this.particles.filter(particle => {
            particle.x += particle.vx * deltaTime * 0.1;
            particle.y += particle.vy * deltaTime * 0.1;
            particle.life -= particle.decay;
            return particle.life > 0;
        });
    }
    
    showCollisionEffect() {
        document.querySelector('.game-container').classList.add('shake');
        setTimeout(() => {
            document.querySelector('.game-container').classList.remove('shake');
        }, 500);
    }
    
    showSuccessModal() {
        const modal = document.getElementById('successModal');
        const knowledgeTip = document.getElementById('knowledgeTip');
        const nextBtn = document.getElementById('nextLevelBtn');
        
        knowledgeTip.textContent = this.levels[this.currentLevel].knowledge;
        
        if (this.currentLevel < 3) {
            nextBtn.style.display = 'inline-block';
            this.unlockLevel(this.currentLevel + 1);
        } else {
            nextBtn.style.display = 'none';
        }
        
        modal.classList.add('active');
        
        // 添加成功效果
        this.canvas.classList.add('success-glow');
        setTimeout(() => {
            this.canvas.classList.remove('success-glow');
        }, 2000);
    }
    
    hideModal() {
        document.getElementById('successModal').classList.remove('active');
    }
    
    showTutorial(text) {
        document.getElementById('tutorialText').textContent = text;
        document.getElementById('tutorialOverlay').classList.add('active');
    }
    
    hideTutorial() {
        document.getElementById('tutorialOverlay').classList.remove('active');
    }
    
    unlockLevel(level) {
        const levelBtn = document.querySelector(`[data-level="${level}"]`);
        if (levelBtn) {
            levelBtn.classList.remove('locked');
        }
    }
    
    nextLevel() {
        this.hideModal();
        if (this.currentLevel < 3) {
            this.startLevel(this.currentLevel + 1);
        }
    }
    
    startGameLoop() {
        const gameLoop = (currentTime) => {
            // 帧率限制
            if (currentTime - this.lastFrameTime < this.frameInterval) {
                if (this.gameState === 'playing') {
                    this.animationFrame = requestAnimationFrame(gameLoop);
                }
                return;
            }
            
            const deltaTime = currentTime - this.lastTime;
            this.lastTime = currentTime;
            this.lastFrameTime = currentTime;
            
            this.update(deltaTime);
            this.render();
            
            if (this.gameState === 'playing') {
                this.animationFrame = requestAnimationFrame(gameLoop);
            }
        };
        
        this.lastTime = performance.now();
        this.lastFrameTime = 0;
        this.animationFrame = requestAnimationFrame(gameLoop);
    }
    
    stopGameLoop() {
        if (this.animationFrame) {
            cancelAnimationFrame(this.animationFrame);
            this.animationFrame = null;
        }
    }
    
    update(deltaTime) {
        this.updateDynamicObstacles(deltaTime);
        this.updateParticles(deltaTime);
    }
    
    render() {
        const ctx = this.ctx;
        const gridSize = this.config.gridSize;
        
        // 清空画布
        ctx.fillStyle = 'rgba(10, 20, 40, 0.9)';
        ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
        
        // 绘制网格
        ctx.strokeStyle = 'rgba(100, 181, 246, 0.1)';
        ctx.lineWidth = 1;
        for (let i = 0; i <= 16; i++) {
            ctx.beginPath();
            ctx.moveTo(i * gridSize, 0);
            ctx.lineTo(i * gridSize, this.canvas.height);
            ctx.stroke();
            
            ctx.beginPath();
            ctx.moveTo(0, i * gridSize);
            ctx.lineTo(this.canvas.width, i * gridSize);
            ctx.stroke();
        }
        
        // 绘制目标点
        ctx.fillStyle = '#00e676';
        ctx.shadowColor = '#00e676';
        ctx.shadowBlur = 10;
        ctx.fillRect(
            this.config.target.x * gridSize + gridSize * 0.1,
            this.config.target.y * gridSize + gridSize * 0.1,
            gridSize * 0.8,
            gridSize * 0.8
        );
        ctx.shadowBlur = 0;
        
        // 绘制静态障碍物
        ctx.fillStyle = '#757575';
        for (let obstacle of this.obstacles) {
            ctx.fillRect(
                obstacle[0] * gridSize + gridSize * 0.05,
                obstacle[1] * gridSize + gridSize * 0.05,
                gridSize * 0.9,
                gridSize * 0.9
            );
        }
        
        // 绘制已发现的隐藏障碍物
        ctx.fillStyle = '#ff5722';
        for (let obstacle of this.hiddenObstacles) {
            if (this.revealedObstacles.has(`${obstacle[0]},${obstacle[1]}`)) {
                ctx.fillRect(
                    obstacle[0] * gridSize + gridSize * 0.05,
                    obstacle[1] * gridSize + gridSize * 0.05,
                    gridSize * 0.9,
                    gridSize * 0.9
                );
            }
        }
        
        // 绘制动态障碍物
        ctx.fillStyle = '#ff9800';
        for (let obstacle of this.dynamicObstacles) {
            ctx.fillRect(
                obstacle.x * gridSize + gridSize * 0.05,
                obstacle.y * gridSize + gridSize * 0.05,
                gridSize * 0.9,
                gridSize * 0.9
            );
        }
        
        // 绘制移动轨迹
        if (this.moveHistory.length > 1) {
            ctx.strokeStyle = 'rgba(100, 181, 246, 0.3)';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(
                this.config.agent.x * gridSize + gridSize / 2,
                this.config.agent.y * gridSize + gridSize / 2
            );
            for (let move of this.moveHistory) {
                ctx.lineTo(
                    move.x * gridSize + gridSize / 2,
                    move.y * gridSize + gridSize / 2
                );
            }
            ctx.stroke();
        }
        
        // 绘制传感器扫描范围
        if (this.sensorActive) {
            ctx.fillStyle = 'rgba(0, 230, 118, 0.1)';
            ctx.strokeStyle = 'rgba(0, 230, 118, 0.3)';
            ctx.lineWidth = 2;
            
            const scanRange = 2;
            for (let dx = -scanRange; dx <= scanRange; dx++) {
                for (let dy = -scanRange; dy <= scanRange; dy++) {
                    if (Math.abs(dx) + Math.abs(dy) <= scanRange) {
                        const x = this.agent.x + dx;
                        const y = this.agent.y + dy;
                        if (x >= 0 && x < 16 && y >= 0 && y < 16) {
                            ctx.fillRect(x * gridSize, y * gridSize, gridSize, gridSize);
                            ctx.strokeRect(x * gridSize, y * gridSize, gridSize, gridSize);
                        }
                    }
                }
            }
        }
        
        // 绘制粒子效果
        for (let particle of this.particles) {
            ctx.fillStyle = particle.color + Math.floor(particle.life * 255).toString(16).padStart(2, '0');
            ctx.fillRect(particle.x - 2, particle.y - 2, 4, 4);
        }
        
        // 绘制智能体
        ctx.fillStyle = '#2196f3';
        ctx.shadowColor = '#2196f3';
        ctx.shadowBlur = 15;
        
        const agentSize = gridSize * this.config.agent.size;
        const agentX = this.agent.x * gridSize + (gridSize - agentSize) / 2;
        const agentY = this.agent.y * gridSize + (gridSize - agentSize) / 2;
        
        ctx.beginPath();
        ctx.arc(
            agentX + agentSize / 2,
            agentY + agentSize / 2,
            agentSize / 2,
            0,
            Math.PI * 2
        );
        ctx.fill();
        ctx.shadowBlur = 0;
        
        // 绘制智能体内部细节
        ctx.fillStyle = '#64b5f6';
        ctx.beginPath();
        ctx.arc(
            agentX + agentSize / 2,
            agentY + agentSize / 2,
            agentSize / 4,
            0,
            Math.PI * 2
        );
        ctx.fill();
    }
}

// 初始化游戏
document.addEventListener('DOMContentLoaded', () => {
    new AgentNavigationGame();
});