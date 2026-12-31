/**
 * taboo 在线音乐 - 微信专属功能模块
 * 功能：微信分享、微信后台播放、微信页面生命周期管理
 * 使用方法：在HTML中引入微信JS-SDK后引入此文件
 */

;(function() {
    'use strict';
    
    // 全局变量
    let weChatAudioManager = null;
    let currentWeChatSong = null;
    let isWeChatEnv = /micromessenger/i.test(navigator.userAgent);
    let isWeChatSDKLoaded = typeof wx !== 'undefined';
    
    /* ==================== 微信配置检查 ==================== */
    function checkWeChatEnvironment() {
        if (!isWeChatEnv) {
            console.log('当前非微信环境，跳过微信专属功能');
            return false;
        }
        
        if (!isWeChatSDKLoaded) {
            console.warn('微信JS-SDK未加载，请确保已引入微信JS-SDK');
            return false;
        }
        
        return true;
    }
    
    /* ==================== 微信后台音频管理器 ==================== */
    class WeChatBackgroundAudioManager {
        constructor() {
            this.manager = null;
            this.isInitialized = false;
            this.currentSong = null;
            this.currentUrl = null;
            this.isPlaying = false;
            
            // 事件回调
            this.callbacks = {
                onPlay: null,
                onPause: null,
                onStop: null,
                onEnded: null,
                onError: null,
                onTimeUpdate: null,
                onWaiting: null,
                onCanPlay: null
            };
        }
        
        // 初始化
        async init() {
            if (!checkWeChatEnvironment()) return false;
            
            return new Promise((resolve) => {
                wx.ready(() => {
                    try {
                        if (typeof wx.getBackgroundAudioManager === 'function') {
                            this.manager = wx.getBackgroundAudioManager();
                            this.setupEvents();
                            this.isInitialized = true;
                            console.log('微信后台音频管理器初始化成功');
                            resolve(true);
                        } else {
                            console.warn('当前公众号不支持后台音频功能，需要企业认证');
                            resolve(false);
                        }
                    } catch (error) {
                        console.error('微信音频管理器初始化异常:', error);
                        resolve(false);
                    }
                });
                
                // 如果微信JS-SDK配置失败，2秒后超时
                setTimeout(() => resolve(false), 2000);
            });
        }
        
        // 设置事件监听
        setupEvents() {
            if (!this.manager) return;
            
            this.manager.onPlay(() => {
                console.log('微信后台音频开始播放');
                this.isPlaying = true;
                this.triggerCallback('onPlay');
            });
            
            this.manager.onPause(() => {
                console.log('微信后台音频暂停');
                this.isPlaying = false;
                this.triggerCallback('onPause');
            });
            
            this.manager.onStop(() => {
                console.log('微信后台音频停止');
                this.isPlaying = false;
                this.triggerCallback('onStop');
            });
            
            this.manager.onEnded(() => {
                console.log('微信后台音频播放结束');
                this.isPlaying = false;
                this.triggerCallback('onEnded');
            });
            
            this.manager.onError((err) => {
                console.error('微信后台音频错误:', err);
                this.triggerCallback('onError', err);
            });
            
            this.manager.onTimeUpdate(() => {
                this.triggerCallback('onTimeUpdate', {
                    currentTime: this.manager.currentTime,
                    duration: this.manager.duration
                });
            });
            
            this.manager.onWaiting(() => {
                console.log('微信后台音频加载中...');
                this.triggerCallback('onWaiting');
            });
            
            this.manager.onCanplay(() => {
                console.log('微信后台音频可以播放');
                this.triggerCallback('onCanPlay');
            });
        }
        
        // 触发回调
        triggerCallback(eventName, data) {
            if (this.callbacks[eventName]) {
                this.callbacks[eventName](data);
            }
        }
        
        // 播放歌曲
        play(song, url) {
            if (!this.isInitialized || !this.manager) {
                console.warn('微信音频管理器未初始化');
                return false;
            }
            
            try {
                this.currentSong = song;
                this.currentUrl = url;
                
                // 设置音频信息（这些信息会显示在微信下拉菜单和锁屏界面）
                this.manager.title = song.name || '未知歌曲';
                this.manager.singer = song.artist ? song.artist.join('/') : '未知歌手';
                this.manager.epname = 'taboo 在线音乐';
                this.manager.coverImgUrl = song.pic || '123.jpg';
                this.manager.src = url;
                this.manager.webUrl = window.location.href;
                
                console.log('微信后台音频开始播放:', song.name);
                return true;
            } catch (error) {
                console.error('微信后台音频播放失败:', error);
                return false;
            }
        }
        
        // 暂停
        pause() {
            if (this.isInitialized && this.manager) {
                this.manager.pause();
                return true;
            }
            return false;
        }
        
        // 继续播放
        resume() {
            if (this.isInitialized && this.manager && this.currentUrl) {
                this.manager.src = this.currentUrl;
                return true;
            }
            return false;
        }
        
        // 停止
        stop() {
            if (this.isInitialized && this.manager) {
                this.manager.stop();
                return true;
            }
            return false;
        }
        
        // 跳转时间
        seek(position) {
            if (this.isInitialized && this.manager) {
                this.manager.seek(position);
                return true;
            }
            return false;
        }
        
        // 获取状态
        getState() {
            if (this.isInitialized && this.manager) {
                return {
                    isPlaying: this.isPlaying,
                    currentTime: this.manager.currentTime,
                    duration: this.manager.duration,
                    src: this.manager.src,
                    title: this.manager.title,
                    singer: this.manager.singer
                };
            }
            return null;
        }
        
        // 同步原生音频状态
        syncFromNative(nativeAudio) {
            if (!this.isInitialized || !this.manager || !nativeAudio) return;
            
            // 同步播放状态
            if (nativeAudio.paused && this.isPlaying) {
                this.pause();
            } else if (!nativeAudio.paused && !this.isPlaying && this.currentUrl) {
                this.resume();
            }
            
            // 同步时间（差异超过1秒时才同步）
            const state = this.getState();
            if (state && Math.abs(state.currentTime - nativeAudio.currentTime) > 1) {
                this.seek(nativeAudio.currentTime);
            }
        }
        
        // 设置回调
        on(eventName, callback) {
            if (this.callbacks.hasOwnProperty(eventName)) {
                this.callbacks[eventName] = callback;
            }
        }
    }
    
    /* ==================== 微信分享功能 ==================== */
    function initWeChatShare() {
        if (!checkWeChatEnvironment()) return;
        
        // 基础分享配置
        const shareConfig = {
            title: 'taboo 在线音乐 - 声音没有边界',
            desc: '欢迎来到 taboo 在线音乐！在这里，声音没有边界，聆听无需许可。',
            imgUrl: '123.jpg',
            link: window.location.href
        };
        
        wx.ready(function() {
            // 分享给朋友
            wx.updateAppMessageShareData({
                title: shareConfig.title,
                desc: shareConfig.desc,
                link: shareConfig.link,
                imgUrl: shareConfig.imgUrl,
                success: function() {
                    console.log('微信分享给朋友配置成功');
                }
            });
            
            // 分享到朋友圈
            wx.updateTimelineShareData({
                title: shareConfig.title,
                link: shareConfig.link,
                imgUrl: shareConfig.imgUrl,
                success: function() {
                    console.log('微信分享到朋友圈配置成功');
                }
            });
            
            // 分享到QQ
            wx.updateQQAppMessageShareData({
                title: shareConfig.title,
                desc: shareConfig.desc,
                link: shareConfig.link,
                imgUrl: shareConfig.imgUrl,
                success: function() {
                    console.log('微信分享到QQ配置成功');
                }
            });
        });
    }
    
    // 动态更新分享内容（播放歌曲时）
    function updateWeChatShare(songTitle, songArtist) {
        if (!checkWeChatEnvironment()) return;
        
        const shareConfig = {
            title: `${songTitle} - ${songArtist}`,
            desc: '我正在 taboo 在线音乐收听这首歌，快来一起听吧！',
            imgUrl: '123.jpg',
            link: window.location.href
        };
        
        wx.ready(function() {
            wx.updateAppMessageShareData({
                title: shareConfig.title,
                desc: shareConfig.desc,
                link: shareConfig.link,
                imgUrl: shareConfig.imgUrl
            });
            
            wx.updateTimelineShareData({
                title: shareConfig.title,
                link: shareConfig.link,
                imgUrl: shareConfig.imgUrl
            });
            
            wx.updateQQAppMessageShareData({
                title: shareConfig.title,
                desc: shareConfig.desc,
                link: shareConfig.link,
                imgUrl: shareConfig.imgUrl
            });
        });
    }
    
    /* ==================== 微信页面生命周期管理 ==================== */
    function setupWeChatPageLifecycle() {
        if (!checkWeChatEnvironment()) return;
        
        // 页面可见性变化（微信中切换标签或回到桌面）
        document.addEventListener('visibilitychange', function() {
            if (document.hidden) {
                console.log('页面隐藏，微信后台音频继续播放');
                // 页面隐藏时，如果微信音频正在播放，会继续在后台播放
            } else {
                console.log('页面显示，同步音频状态');
                // 页面重新显示时，同步音频状态
                if (weChatAudioManager && weChatAudioManager.isInitialized) {
                    const state = weChatAudioManager.getState();
                    if (state && state.isPlaying) {
                        // 更新播放按钮状态
                        const playIcon = document.getElementById('playIcon');
                        if (playIcon) playIcon.className = 'fas fa-pause';
                    }
                }
            }
        });
        
        // 微信特定的页面事件（如果可用）
        if (typeof wx.onShow === 'function') {
            wx.onShow(() => {
                console.log('微信页面显示');
                // 页面显示时的处理
            });
            
            wx.onHide(() => {
                console.log('微信页面隐藏');
                // 页面隐藏时的处理
            });
        }
    }
    
    /* ==================== 与原播放器同步的功能 ==================== */
    
    // 监听原播放器的播放事件
    function setupNativeAudioSync() {
        const nativeAudio = document.getElementById('audioPlayer');
        if (!nativeAudio) return;
        
        // 播放事件
        nativeAudio.addEventListener('play', () => {
            if (weChatAudioManager && weChatAudioManager.isInitialized) {
                if (currentWeChatSong && weChatAudioManager.currentUrl) {
                    weChatAudioManager.resume();
                }
            }
        });
        
        // 暂停事件
        nativeAudio.addEventListener('pause', () => {
            if (weChatAudioManager && weChatAudioManager.isInitialized) {
                weChatAudioManager.pause();
            }
        });
        
        // 跳转事件
        nativeAudio.addEventListener('seeked', () => {
            if (weChatAudioManager && weChatAudioManager.isInitialized) {
                weChatAudioManager.seek(nativeAudio.currentTime);
            }
        });
        
        // 结束事件
        nativeAudio.addEventListener('ended', () => {
            if (weChatAudioManager && weChatAudioManager.isInitialized) {
                weChatAudioManager.stop();
            }
        });
        
        // 定期同步状态（每5秒）
        setInterval(() => {
            if (weChatAudioManager && weChatAudioManager.isInitialized && !nativeAudio.paused) {
                weChatAudioManager.syncFromNative(nativeAudio);
            }
        }, 5000);
    }
    
    // 拦截原播放器的playSong函数
    function interceptPlaySongFunction() {
        // 保存原函数
        const originalPlaySong = window.playSong;
        
        if (!originalPlaySong) {
            console.warn('原playSong函数未找到');
            return;
        }
        
        // 替换为增强版函数
        window.playSong = async function(song) {
            // 1. 调用原函数
            await originalPlaySong.call(this, song);
            
            // 2. 启动微信后台音频
            if (weChatAudioManager && weChatAudioManager.isInitialized) {
                // 获取音频URL
                const url = await getSongUrlForWeChat(song);
                if (url) {
                    currentWeChatSong = song;
                    weChatAudioManager.play(song, url);
                    
                    // 更新微信分享信息
                    updateWeChatShare(song.name, song.artist.join('/'));
                }
            }
        };
    }
    
    // 获取歌曲URL（为微信优化）
    async function getSongUrlForWeChat(song) {
        try {
            const songId = (song && typeof song === 'object') ? song.id : song;
            const source = (song && song.source) || '';
            const qs = ['id=' + encodeURIComponent(songId)];
            if (source) qs.push('source=' + encodeURIComponent(source));
            if (song && song.name) qs.push('name=' + encodeURIComponent(song.name));
            const artist = (song && Array.isArray(song.artist)) ? song.artist.join(' ') : ((song && song.artist) || '');
            if (artist) qs.push('artist=' + encodeURIComponent(artist));

            // 酷我曲目：浏览器端签名（国内网络才拿得到全曲），拿不到再走服务器
            if ((source === 'kw' || source === 'kuwo') && typeof window.signKuwoUrl === 'function') {
                const direct = await window.signKuwoUrl(songId, 'exhigh');
                if (direct) return direct.replace(/^http:\/\//, 'https://');
            }

            const res = await fetch('proxy.php?' + qs.join('&'));
            if (res.ok) {
                const data = await res.json();
                if (data.success && data.data?.url) {
                    return data.data.url.replace('http://', 'https://');
                }
            }
            return null;
        } catch (e) {
            console.error('获取微信音频URL失败:', e);
            return null;
        }
    }
    
    /* ==================== 初始化函数 ==================== */
    async function initWeChatFeatures() {
        if (!checkWeChatEnvironment()) {
            console.log('微信环境检查未通过，跳过微信功能初始化');
            return;
        }
        
        console.log('开始初始化微信专属功能...');
        
        // 1. 初始化微信分享
        initWeChatShare();
        
        // 2. 初始化微信后台音频管理器
        weChatAudioManager = new WeChatBackgroundAudioManager();
        const audioSuccess = await weChatAudioManager.init();
        
        if (audioSuccess) {
            console.log('微信后台音频功能已启用');
            
            // 设置微信音频事件回调
            setupWeChatAudioCallbacks();
            
            // 同步原播放器控制
            setupNativeAudioSync();
            
            // 拦截原播放函数
            interceptPlaySongFunction();
        } else {
            console.log('微信后台音频功能未启用，使用普通播放模式');
        }
        
        // 3. 设置微信页面生命周期
        setupWeChatPageLifecycle();
        
        console.log('微信专属功能初始化完成');
    }
    
    // 设置微信音频事件回调
    function setupWeChatAudioCallbacks() {
        if (!weChatAudioManager) return;
        
        // 播放状态变化时更新UI
        weChatAudioManager.on('onPlay', () => {
            const playIcon = document.getElementById('playIcon');
            if (playIcon) playIcon.className = 'fas fa-pause';
        });
        
        weChatAudioManager.on('onPause', () => {
            const playIcon = document.getElementById('playIcon');
            if (playIcon) playIcon.className = 'fas fa-play';
        });
        
        weChatAudioManager.on('onTimeUpdate', (data) => {
            // 更新进度条（如果微信音频在播放而页面音频不在播放）
            const nativeAudio = document.getElementById('audioPlayer');
            if (nativeAudio && nativeAudio.paused) {
                const prog = document.getElementById('progressBar');
                if (prog && data.duration) {
                    prog.value = (data.currentTime / data.duration) * 100 || 0;
                }
            }
        });
    }
    
    /* ==================== 微信置顶引导功能 ==================== */
    function setupWeChatFloatGuide() {
        if (!isWeChatEnv) return;
        
        // 创建引导元素
        const guide = document.createElement('div');
        guide.id = 'wechat-float-guide';
        guide.className = 'wechat-guide-overlay';
        guide.style.display = 'none';
        
        guide.innerHTML = `
            <div class="wechat-guide-box">
                <div class="wechat-guide-icon">
                    <svg viewBox="0 0 24 24">
                        <path d="M12 3v10.55c-.59-.34-1.27-.55-2-.55-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z"/>
                    </svg>
                </div>
                <h3 class="wechat-guide-title">保持音乐播放的小技巧</h3>
                <div class="wechat-guide-steps">
                    <p class="wechat-guide-step"><span class="step-number">1.</span> 点击右上角 <strong class="step-highlight">···</strong> 或 <strong class="step-highlight">⋮</strong></p>
                    <p class="wechat-guide-step"><span class="step-number">2.</span> 选择 <strong class="step-highlight-success">"在聊天中置顶"</strong></p>
                    <p class="wechat-guide-step"><span class="step-number">3.</span> 这样音乐就能在后台继续播放啦！</p>
                </div>
                <button id="close-float-guide" class="wechat-guide-btn">知道了，不再提示</button>
            </div>
        `;
        
        document.body.appendChild(guide);
        
        // 关闭按钮事件
        document.getElementById('close-float-guide').addEventListener('click', function() {
            guide.style.display = 'none';
            localStorage.setItem('wechat_float_guide_closed', Date.now());
        });
        
        // 按钮悬停效果
        const closeBtn = document.getElementById('close-float-guide');
        closeBtn.addEventListener('mouseenter', function() {
            this.style.transform = 'translateY(-3px)';
            this.style.boxShadow = '0 10px 25px rgba(255, 110, 199, 0.4)';
        });
        
        closeBtn.addEventListener('mouseleave', function() {
            this.style.transform = 'translateY(0)';
            this.style.boxShadow = 'none';
        });
    }
    
    // 显示置顶引导
    function showFloatGuide() {
        if (!isWeChatEnv) return;
        
        const lastClosed = localStorage.getItem('wechat_float_guide_closed');
        const now = Date.now();
        
        // 如果7天内已经关闭过，不再显示
        if (lastClosed && (now - lastClosed) < 7 * 24 * 60 * 60 * 1000) {
            return;
        }
        
        const guide = document.getElementById('wechat-float-guide');
        if (guide) {
            guide.style.display = 'flex';
        }
    }
    
    // 微信自动播放助手
    function setupAutoPlayHelper() {
        if (!isWeChatEnv) return;
        
        const audio = document.getElementById('audioPlayer');
        if (!audio) return;
        
        // 监听首次播放
        let hasPlayed = false;
        
        audio.addEventListener('play', function() {
            if (!hasPlayed) {
                hasPlayed = true;
                
                // 首次播放后，延迟显示置顶引导
                setTimeout(showFloatGuide, 3000);
                
                // 激活音频保持
                activateAudioKeepAlive();
            }
        });
    }
    
    // 尝试保持音频播放
    function activateAudioKeepAlive() {
        const audio = document.getElementById('audioPlayer');
        if (!audio) return;
        
        // 页面隐藏时尝试保持播放
        document.addEventListener('visibilitychange', function() {
            if (document.hidden) {
                // 页面隐藏时，尝试保持播放
                if (!audio.paused) {
                    audio.dataset.wasPlaying = 'true';
                }
            } else {
                // 页面恢复时，检查是否需要恢复播放
                if (audio.dataset.wasPlaying === 'true') {
                    delete audio.dataset.wasPlaying;
                    audio.play().catch(e => console.log('恢复播放失败:', e));
                }
            }
        });
        
        // 监听音频暂停（可能是微信自动暂停的）
        audio.addEventListener('pause', function() {
            if (document.hidden && audio.currentTime > 0) {
                // 如果在后台被暂停，尝试重新播放
                setTimeout(() => {
                    audio.play().catch(e => console.log('后台恢复失败'));
                }, 100);
            }
        });
    }
    
    /* ==================== 简单微信助手 ==================== */
    function initWeChatSimpleHelper() {
        if (!isWeChatEnv) return;
        
        console.log('微信环境检测: 正在优化播放体验...');
        
        // 设置置顶引导
        setupWeChatFloatGuide();
        
        // 设置自动播放助手
        setupAutoPlayHelper();
        
        // 添加浏览器打开提示（仅当播放时）
        setTimeout(() => {
            const audio = document.getElementById('audioPlayer');
            if (audio) {
                audio.addEventListener('play', function() {
                    // 如果当前在微信中播放，在标题栏提示
                    document.title = ' ' + (document.title.replace(' ', ''));
                });
            }
        }, 1000);
    }
    
    /* ==================== 公共API ==================== */
    
    // 导出到全局对象
    window.WeChatModule = {
        // 属性
        isWeChatEnv: isWeChatEnv,
        isWeChatSDKLoaded: isWeChatSDKLoaded,
        audioManager: weChatAudioManager,
        
        // 方法
        init: initWeChatFeatures,
        updateShare: updateWeChatShare,
        checkEnvironment: checkWeChatEnvironment,
        
        // 工具方法
        playSongWithWeChat: async function(song) {
            if (!weChatAudioManager || !weChatAudioManager.isInitialized) {
                console.warn('微信音频管理器未就绪');
                return false;
            }
            
            const url = await getSongUrlForWeChat(song);
            if (!url) return false;
            
            return weChatAudioManager.play(song, url);
        },
        
        // 获取微信音频状态
        getWeChatAudioState: function() {
            return weChatAudioManager ? weChatAudioManager.getState() : null;
        },
        
        // 手动同步音频状态
        syncAudioState: function() {
            const nativeAudio = document.getElementById('audioPlayer');
            if (weChatAudioManager && nativeAudio) {
                weChatAudioManager.syncFromNative(nativeAudio);
                return true;
            }
            return false;
        },
        
        // 微信置顶引导相关
        showFloatGuide: showFloatGuide
    };
    
    /* ==================== 自动初始化 ==================== */
    
    // 当DOM加载完成后初始化
    document.addEventListener('DOMContentLoaded', function() {
        // 初始化简单微信助手（无公众号模式）
        initWeChatSimpleHelper();
        
        // 延迟初始化微信专属功能
        setTimeout(() => {
            if (window.WeChatModule) {
                window.WeChatModule.init();
            }
        }, 1000);
    });
    
    // 如果微信JS-SDK在之后加载，重新初始化
    if (typeof wx === 'undefined') {
        // 监听微信JS-SDK加载
        const checkWxSDK = setInterval(() => {
            if (typeof wx !== 'undefined') {
                clearInterval(checkWxSDK);
                isWeChatSDKLoaded = true;
                
                // 重新初始化微信功能
                if (window.WeChatModule) {
                    setTimeout(() => {
                        window.WeChatModule.init();
                    }, 500);
                }
            }
        }, 1000);
        
        // 10秒后停止检查
        setTimeout(() => {
            clearInterval(checkWxSDK);
        }, 10000);
    }
    
    console.log('微信专属功能模块加载完成');
})();