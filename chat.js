

/**
 * إدارة المحادثة
 * تطوير: SEVEN_CODE7
 */

const Chat = {
  messages: [],
  currentMode: 'learn',
  isTyping: false,
  uploadedImages: [],

  /**
   * تهيئة المحادثة
   */
  init() {
    this.loadMessages();
    this.setupEventListeners();
    this.setupDragAndDrop();
  },

  /**
   * إعداد مستمعي الأحداث
   */
  setupEventListeners() {
    const sendBtn = document.getElementById('sendBtn');
    const messageInput = document.getElementById('messageInput');
    const uploadBtn = document.getElementById('uploadBtn');
    const fileInput = document.getElementById('fileInput');
    const editBtn = document.getElementById('editBtn');
    const repeatBtn = document.getElementById('repeatBtn');
    const clearBtn = document.getElementById('clearBtn');
    const exportBtn = document.getElementById('exportBtn');
    const voiceBtn = document.getElementById('voiceBtn');
    const emojiBtn = document.getElementById('emojiBtn');
    const fullscreenBtn = document.getElementById('fullscreenBtn');

    // إرسال الرسالة
    sendBtn.addEventListener('click', () => this.sendMessage());
    messageInput.addEventListener('keypress', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        this.sendMessage();
      }
    });

    // رفع الصور
    uploadBtn.addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', (e) => this.handleFileUpload(e));

    // تحرير آخر رسالة
    editBtn.addEventListener('click', () => this.editLastMessage());

    // إعادة إرسال
    repeatBtn.addEventListener('click', () => this.repeatLastMessage());

    // مسح الذاكرة
    clearBtn.addEventListener('click', () => this.clearMemory());

    // تصدير الجلسة
    exportBtn.addEventListener('click', () => this.exportSession());

    // الإدخال الصوتي
    voiceBtn.addEventListener('click', () => this.startVoiceInput());

    // منتقي الإيموجي
    emojiBtn.addEventListener('click', () => this.toggleEmojiPicker());

    // ملء الشاشة
    fullscreenBtn.addEventListener('click', () => this.toggleFullscreen());
  },

  /**
   * إعداد السحب والإفلات
   */
  setupDragAndDrop() {
    const dropZone = document.getElementById('dropZone');

    dropZone.addEventListener('dragover', (e) => {
      e.preventDefault();
      dropZone.style.borderColor = 'var(--brand)';
      dropZone.style.backgroundColor = 'rgba(102, 126, 234, 0.05)';
    });

    dropZone.addEventListener('dragleave', (e) => {
      e.preventDefault();
      dropZone.style.borderColor = '';
      dropZone.style.backgroundColor = '';
    });

    dropZone.addEventListener('drop', (e) => {
      e.preventDefault();
      dropZone.style.borderColor = '';
      dropZone.style.backgroundColor = '';

      const files = Array.from(e.dataTransfer.files).filter(file => 
        file.type.startsWith('image/')
      );

      if (files.length > 0) {
        this.handleFiles(files);
      }
    });
  },

  /**
   * معالجة رفع الملفات
   */
  async handleFileUpload(event) {
    const files = Array.from(event.target.files);
    await this.handleFiles(files);
    event.target.value = ''; // إعادة تعيين الإدخال
  },

  /**
   * معالجة الملفات
   */
  async handleFiles(files) {
    for (const file of files) {
      if (file.type.startsWith('image/')) {
        try {
          const base64 = await Utils.imageToBase64(file);
          this.uploadedImages.push(base64);
          this.displayImageThumbnail(base64);
        } catch (err) {
          console.error('خطأ في معالجة الصورة:', err);
          Notification.show('خطأ في رفع الصورة', 'error');
        }
      }
    }
  },

  /**
   * عرض صورة مصغرة
   */
  displayImageThumbnail(base64) {
    const thumbsContainer = document.getElementById('thumbs');
    const thumb = document.createElement('div');
    thumb.className = 'thumb';
    
    const img = document.createElement('img');
    img.src = base64;
    img.onclick = () => this.showImageModal(base64);
    
    const removeBtn = document.createElement('button');
    removeBtn.className = 'x';
    removeBtn.textContent = '×';
    removeBtn.onclick = (e) => {
      e.stopPropagation();
      this.removeImage(base64, thumb);
    };
    
    thumb.appendChild(img);
    thumb.appendChild(removeBtn);
    thumbsContainer.appendChild(thumb);
  },

  /**
   * إزالة صورة
   */
  removeImage(base64, thumbElement) {
    const index = this.uploadedImages.indexOf(base64);
    if (index > -1) {
      this.uploadedImages.splice(index, 1);
    }
    if (thumbElement && thumbElement.remove) thumbElement.remove();
  },

  /**
   * عرض الصورة في مودال
   */
  showImageModal(src) {
    const modal = document.getElementById('imageModal');
    const modalImage = document.getElementById('modalImage');
    modalImage.src = src;
    modal.classList.add('active');
  },

  /**
   * إرسال رسالة - محسن مع التحقق والأمان
   */
  async sendMessage() {
    PerformanceMonitor.start('chat_sendMessage');

    try {
      const input = Utils.getElement('#messageInput');
      if (!input) {
        throw new Error('Message input not found');
      }

      const text = SecurityUtils.sanitizeInput(input.value.trim());

      if (!text && this.uploadedImages.length === 0) {
        Logger.warn('Empty message and no images');
        return;
      }

      // Validate message length
      if (text.length > 10000) {
        Notification.show('الرسالة طويلة جداً (الحد الأقصى 10000 حرف)', 'warning');
        return;
      }

      // إضافة رسالة المستخدم
      this.addMessage('user', text, this.uploadedImages);

      // مسح الإدخال
      input.value = '';
      const thumbsContainer = Utils.getElement('#thumbs');
      if (thumbsContainer) {
        thumbsContainer.innerHTML = '';
      }
      const images = [...this.uploadedImages];
      this.uploadedImages = [];

      // عرض مؤشر الكتابة
      this.showTyping();

      // الحصول على الرد من الذكاء الاصطناعي مع إعادة المحاولة
      const response = await this._sendMessageWithRetry(text, images);

      // إخفاء مؤشر الكتابة
      this.hideTyping();

      if (response.success) {
        // إضافة رسالة الذكاء الاصطناعي
        this.addMessage('assistant', response.message);

        // تحديث الإحصائيات
        this.updateStats(response.duration);

        // حفظ الرسائل
        this.saveMessages();

        Logger.info('Message sent successfully');
      } else {
        // عرض رسالة خطأ
        const errorMessage = response.error || 'عذراً، حدث خطأ في الاتصال. يرجى المحاولة مرة أخرى.';
        this.addMessage('assistant', errorMessage);
        Notification.show('خطأ في الاتصال', 'error');
        Logger.error('Message send failed:', response.error);
      }

    } catch (err) {
      Logger.error('Error in sendMessage:', err);
      this.hideTyping();
      Notification.show('حدث خطأ غير متوقع', 'error');
    } finally {
      PerformanceMonitor.end('chat_sendMessage');
    }
  },

  async _sendMessageWithRetry(text, images, attempt = 1) {
    const startTime = Date.now();

    try {
      const response = await this.getAIResponse(text, images);
      const endTime = Date.now();
      const duration = Math.round((endTime - startTime) / 1000);

      return { ...response, duration };
    } catch (err) {
      if (attempt < CONFIG.api.retries && (err instanceof NetworkError)) {
        Logger.warn(`Retry attempt ${attempt} for AI request`);
        await new Promise(resolve => setTimeout(resolve, 1000 * attempt)); // Exponential backoff
        return this._sendMessageWithRetry(text, images, attempt + 1);
      }
      throw err;
    }
  },

  /**
   * الحصول على رد من الذكاء الاصطناعي
   */
  async getAIResponse(text, images = []) {
    const mode = CONFIG.modes[this.currentMode];
    const systemPrompt = mode.systemPrompt;

    // بناء سياق المحادثة
    const context = this.messages.slice(-10).map(msg => ({
      role: msg.role,
      content: msg.text
    }));

    if (images.length > 0) {
      return await AI.sendMessageWithImages(text, images, systemPrompt);
    } else {
      return await AI.sendMessageWithContext(text, context, systemPrompt);
    }
  },

  /**
   * إضافة رسالة
   */
  addMessage(role, text, images = []) {
    const message = {
      id: Utils.generateId(),
      role,
      text,
      images,
      timestamp: new Date().toISOString()
    };

    this.messages.push(message);
    this.renderMessage(message);
    this.scrollToBottom();
  },

  /**
   * عرض رسالة
   */
  renderMessage(message) {
    const chatbox = document.getElementById('chatMessages');
    if (!chatbox) return;

    // إزالة رسالة الترحيب إذا كانت موجودة
    const welcomeMessage = chatbox.querySelector('.welcome-message');
    if (welcomeMessage) {
      welcomeMessage.remove();
    }

    const row = document.createElement('div');
    row.className = 'row';
    row.dataset.messageId = message.id;

    const msg = document.createElement('div');
    msg.className = `msg ${message.role === 'user' ? 'user' : 'ai'}`;

    // النص
    if (message.text) {
      const textContent = document.createElement('div');
      textContent.innerHTML = Utils.markdownToHTML(message.text);
      msg.appendChild(textContent);
    }

    // الصور
    if (message.images && message.images.length > 0) {
      message.images.forEach(img => {
        const image = document.createElement('img');
        image.src = img;
        image.onclick = () => this.showImageModal(img);
        msg.appendChild(image);
      });
    }

    // الطابع الزمني
    const timestamp = document.createElement('div');
    timestamp.className = 'ts';
    timestamp.textContent = Utils.formatShortDate(message.timestamp);
    msg.appendChild(timestamp);

    row.appendChild(msg);
    chatbox.appendChild(row);
  },

  /**
   * عرض مؤشر الكتابة
   */
  showTyping() {
    const typing = document.getElementById('typing');
    typing.classList.add('active');
    this.isTyping = true;
  },

  /**
   * إخفاء مؤشر الكتابة
   */
  hideTyping() {
    const typing = document.getElementById('typing');
    typing.classList.remove('active');
    this.isTyping = false;
  },

  /**
   * التمرير إلى الأسفل
   */
  scrollToBottom() {
    const chatbox = document.getElementById('chatMessages');
    chatbox.scrollTop = chatbox.scrollHeight;
  },

  /**
   * تحرير آخر رسالة
   */
  editLastMessage() {
    const userMessages = this.messages.filter(m => m.role === 'user');
    if (userMessages.length === 0) return;

    const lastMessage = userMessages[userMessages.length - 1];
    const input = document.getElementById('messageInput');
    input.value = lastMessage.text;
    input.focus();

    // حذف آخر رسالتين (المستخدم والذكاء الاصطناعي)
    this.messages = this.messages.slice(0, -2);
    this.renderMessages();
  },

  /**
   * إعادة إرسال
   */
  async repeatLastMessage() {
    const userMessages = this.messages.filter(m => m.role === 'user');
    if (userMessages.length === 0) return;

    const lastMessage = userMessages[userMessages.length - 1];
    
    // حذف آخر رد من الذكاء الاصطناعي
    if (this.messages[this.messages.length - 1].role === 'assistant') {
      this.messages.pop();
    }

    // إعادة الإرسال
    this.showTyping();
    const startTime = Date.now();
    const response = await this.getAIResponse(lastMessage.text, lastMessage.images || []);
    const endTime = Date.now();
    const duration = Math.round((endTime - startTime) / 1000);
    this.hideTyping();

    if (response.success) {
      this.addMessage('assistant', response.message);
      this.updateStats(duration);
      this.saveMessages();
    }
  },

  /**
   * مسح الذاكرة
   */
  clearMemory() {
    if (confirm('هل أنت متأكد من مسح جميع الرسائل؟')) {
      this.messages = [];
      this.renderMessages();
      this.saveMessages();
      Notification.show('تم مسح الذاكرة بنجاح', 'success');
    }
  },

  /**
   * تصدير الجلسة
   */
  exportSession() {
    const data = Storage.exportAll();
    const filename = `nebras_export_${new Date().toISOString().split('T')[0]}.json`;
    Utils.downloadJSON(data, filename);
    Notification.show('تم تصدير الجلسة بنجاح', 'success');
  },

  /**
   * بدء الإدخال الصوتي
   */
  startVoiceInput() {
    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
      Notification.show('المتصفح لا يدعم التعرف على الصوت', 'error');
      return;
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognition = new SpeechRecognition();
    
    recognition.lang = 'ar-SA';
    recognition.continuous = false;
    recognition.interimResults = false;

    const voiceBtn = document.getElementById('voiceBtn');
    voiceBtn.classList.add('pulse');

    recognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      const input = document.getElementById('messageInput');
      input.value = transcript;
      voiceBtn.classList.remove('pulse');
      Utils.playSound(800, 100);
    };

    recognition.onerror = (event) => {
      console.error('خطأ في التعرف على الصوت:', event.error);
      voiceBtn.classList.remove('pulse');
      Notification.show('خطأ في التعرف على الصوت', 'error');
    };

    recognition.onend = () => {
      voiceBtn.classList.remove('pulse');
    };

    recognition.start();
    Utils.playSound(600, 100);
  },

  /**
   * تبديل منتقي الإيموجي
   */
  toggleEmojiPicker() {
    const picker = document.getElementById('emojiPicker');
    picker.style.display = picker.style.display === 'none' ? 'block' : 'none';
  },

  /**
   * إدراج إيموجي
   */
  insertEmoji(emoji) {
    const input = document.getElementById('messageInput');
    const start = input.selectionStart;
    const end = input.selectionEnd;
    const text = input.value;
    
    input.value = text.substring(0, start) + emoji + text.substring(end);
    input.focus();
    input.selectionStart = input.selectionEnd = start + emoji.length;
    
    this.toggleEmojiPicker();
  },

  /**
   * تبديل ملء الشاشة
   */
  toggleFullscreen() {
    const mainContent = document.querySelector('.main-content');
    
    if (!document.fullscreenElement) {
      mainContent.requestFullscreen().catch(err => {
        console.error('خطأ في ملء الشاشة:', err);
      });
    } else {
      document.exitFullscreen();
    }
  },

  /**
   * تحديث الإحصائيات
   */
  updateStats(duration) {
    const stats = Storage.getStats();
    
    stats.questionsCount++;
    stats.pointsCount += 10;
    stats.totalTime += duration;
    
    // تحديث المستوى
    const newLevel = Math.floor(stats.pointsCount / 100) + 1;
    if (newLevel > stats.learningLevel) {
      stats.learningLevel = newLevel;
      Notification.show(`تهانينا! وصلت إلى المستوى ${newLevel}`, 'success');
      Utils.playSound(800, 200);
    }
    
    // تحديث السلسلة
    const today = new Date().toDateString();
    const lastVisit = stats.lastVisit ? new Date(stats.lastVisit).toDateString() : null;
    
    if (lastVisit !== today) {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      const yesterdayStr = yesterday.toDateString();
      
      if (lastVisit === yesterdayStr) {
        stats.streakCount++;
      } else if (lastVisit !== today) {
        stats.streakCount = 1;
      }
    }
    
    stats.lastVisit = new Date().toISOString();
    
    Storage.saveStats(stats);
    this.displayStats();
    this.checkBadges(stats);
  },

  /**
   * عرض الإحصائيات
   */
  displayStats() {
    const stats = Storage.getStats();
    
    if (document.getElementById('questionsCount'))
      document.getElementById('questionsCount').textContent = stats.questionsCount;
    if (document.getElementById('learningLevel'))
      document.getElementById('learningLevel').textContent = stats.learningLevel;
    if (document.getElementById('pointsCount'))
      document.getElementById('pointsCount').textContent = stats.pointsCount;
    if (document.getElementById('streakCount'))
      document.getElementById('streakCount').textContent = stats.streakCount;
    
    const totalMinutes = Math.floor(stats.totalTime / 60);
    if (document.getElementById('totalTime'))
      document.getElementById('totalTime').textContent = totalMinutes + 'د';
    const progress = Math.min((stats.pointsCount % 100), 100);
    if (document.getElementById('progressBar'))
      document.getElementById('progressBar').style.width = progress + '%';
    if (document.getElementById('progressText'))
      document.getElementById('progressText').textContent = progress + '%';
  },

  /**
   * التحقق من الشارات
   */
  checkBadges(stats) {
    const currentBadges = Storage.getBadges();
    
    CONFIG.badges.forEach(badge => {
      if (stats.pointsCount >= badge.requirement && !currentBadges.includes(badge.id)) {
        Storage.addBadge(badge.id);
        this.displayBadges();
        Notification.show(`حصلت على شارة جديدة: ${badge.name} ${badge.icon}`, 'success');
        Utils.playSound(1000, 300);
      }
    });
  },

  /**
   * عرض الشارات
   */
  displayBadges() {
    const badgesContainer = document.getElementById('badgesContainer');
    if (!badgesContainer) return;
    const userBadges = Storage.getBadges();
    
    badgesContainer.innerHTML = '';
    
    userBadges.forEach(badgeId => {
      const badge = CONFIG.badges.find(b => b.id === badgeId);
      if (badge) {
        const badgeElement = document.createElement('span');
        badgeElement.className = 'badge';
        badgeElement.innerHTML = `${badge.icon} ${badge.name}`;
        badgesContainer.appendChild(badgeElement);
      }
    });
  },

  /**
   * حفظ الرسائل
   */
  saveMessages() {
    Storage.saveMessages(this.messages);
  },

  /**
   * تحميل الرسائل
   */
  loadMessages() {
    this.messages = Storage.getMessages();
    this.renderMessages();
    this.displayStats();
    this.displayBadges();
  },

  /**
   * عرض جميع الرسائل
   */
  renderMessages() {
    const chatbox = document.getElementById('chatMessages');
    chatbox.innerHTML = '';
    
    if (this.messages.length === 0) {
      chatbox.innerHTML = `
        <div class="welcome-message">
          <div class="welcome-icon">🎓</div>
          <h2>مرحباً بك في نبراس!</h2>
          <p>منصة التعلم الذكية المدعومة بالذكاء الاصطناعي</p>
          <div class="quick-actions">
            <button class="quick-btn" onclick="sendQuickMessage('ما هو الذكاء الاصطناعي؟')">
              <i class="fas fa-robot"></i> ما هو الذكاء الاصطناعي؟
            </button>
            <button class="quick-btn" onclick="sendQuickMessage('كيف أبدأ تعلم البرمجة؟')">
              <i class="fas fa-code"></i> كيف أبدأ تعلم البرمجة؟
            </button>
            <button class="quick-btn" onclick="sendQuickMessage('أريد تحدياً في الرياضيات')">
              <i class="fas fa-calculator"></i> تحدي في الرياضيات
            </button>
          </div>
        </div>
      `;
    } else {
      this.messages.forEach(message => this.renderMessage(message));
    }
  }
};

// وظائف عامة
function sendQuickMessage(message) {
  const input = document.getElementById('messageInput');
  input.value = message;
  Chat.sendMessage();
}

function closeModal() {
  const modal = document.getElementById('imageModal');
  modal.classList.remove('active');
}

function insertEmoji(emoji) {
  Chat.insertEmoji(emoji);
}

// إغلاق منتقي الإيموجي عند النقر خارجه
document.addEventListener('click', (e) => {
  const picker = document.getElementById('emojiPicker');
  const emojiBtn = document.getElementById('emojiBtn');
  
  if (picker && !picker.contains(e.target) && e.target !== emojiBtn && !emojiBtn.contains(e.target)) {
    picker.style.display = 'none';
  }
});

/** تحسين متقدم: نظام حماية شامل وتهيئة آمنة */
(function initializeNebras() {
  'use strict';

  Logger.info('Initializing Nebras application...');

  // Enhanced global protection
  if (!window._nebrasGlobalsInjected) {
    window._nebrasGlobalsInjected = true;

    // Secure global object injection
    const globals = {
      Utils, Storage, Modes, AI, Lab, Library, Challenges, Analytics, Settings, Chat,
      ValidationError, NetworkError, SecurityError, SecurityUtils, Logger, PerformanceMonitor
    };

    Object.entries(globals).forEach(([name, obj]) => {
      if (!window[name]) {
        Object.defineProperty(window, name, {
          value: obj,
          writable: false,
          configurable: false,
          enumerable: true
        });
      }
    });
  }

  // Enhanced global functions with error handling
  const globalFunctions = {
    switchMode: (modeId) => {
      try {
        if (typeof modeId !== 'string') throw new ValidationError('Invalid mode ID', 'modeId');
        Modes.switchMode(modeId);
      } catch (err) {
        Logger.error('Error switching mode:', err);
        Notification.show('خطأ في تبديل الوضع', 'error');
      }
    },

    startLearning: () => {
      try {
        Modes.startLearning();
      } catch (err) {
        Logger.error('Error starting learning:', err);
        Notification.show('خطأ في بدء التعلم', 'error');
      }
    },

    loadSevenCodeContent: async () => {
      try {
        const message = `أخبرني عن قناة SEVEN_CODE7 على يوتيوب وما هي أنواع المحتوى التعليمي الذي تقدمه في مجال البرمجة والتقنية.`;
        const messageInput = Utils.getElement('#messageInput');
        if (messageInput) {
          messageInput.value = message;
          await Chat.sendMessage();
        }
      } catch (err) {
        Logger.error('Error loading Seven Code content:', err);
        Notification.show('خطأ في تحميل المحتوى', 'error');
      }
    },

    changeTheme: (theme) => {
      try {
        if (!['light', 'dark', 'auto'].includes(theme)) {
          throw new ValidationError('Invalid theme', 'theme');
        }
        const settings = Storage.getSettings();
        settings.theme = theme;
        Storage.saveSettings(settings);
        Settings.applyTheme(theme);
        Logger.info(`Theme changed to: ${theme}`);
      } catch (err) {
        Logger.error('Error changing theme:', err);
      }
    },

    changePrimaryColor: (color) => {
      try {
        if (!/^#[0-9A-F]{6}$/i.test(color)) {
          throw new ValidationError('Invalid color format', 'color');
        }
        Settings.applyPrimaryColor(color);
        Logger.info(`Primary color changed to: ${color}`);
      } catch (err) {
        Logger.error('Error changing primary color:', err);
      }
    },

    changeFontSize: (size) => {
      try {
        if (!['small', 'medium', 'large'].includes(size)) {
          throw new ValidationError('Invalid font size', 'size');
        }
        Settings.applyFontSize(size);
        Logger.info(`Font size changed to: ${size}`);
      } catch (err) {
        Logger.error('Error changing font size:', err);
      }
    },

    toggleNotifications: (enabled) => {
      try {
        const settings = Storage.getSettings();
        settings.notificationsEnabled = Boolean(enabled);
        Storage.saveSettings(settings);
        Logger.info(`Notifications ${enabled ? 'enabled' : 'disabled'}`);
      } catch (err) {
        Logger.error('Error toggling notifications:', err);
      }
    },

    toggleSound: (enabled) => {
      try {
        const settings = Storage.getSettings();
        settings.soundEnabled = Boolean(enabled);
        Storage.saveSettings(settings);
        Logger.info(`Sound ${enabled ? 'enabled' : 'disabled'}`);
      } catch (err) {
        Logger.error('Error toggling sound:', err);
      }
    },

    changeDetailLevel: (level) => {
      try {
        if (!['low', 'medium', 'high'].includes(level)) {
          throw new ValidationError('Invalid detail level', 'level');
        }
        const settings = Storage.getSettings();
        settings.detailLevel = level;
        Storage.saveSettings(settings);
        Logger.info(`Detail level changed to: ${level}`);
      } catch (err) {
        Logger.error('Error changing detail level:', err);
      }
    },

    saveSettings: () => {
      try {
        Settings.saveSettings();
        Notification.show('تم حفظ الإعدادات بنجاح', 'success');
      } catch (err) {
        Logger.error('Error saving settings:', err);
        Notification.show('خطأ في حفظ الإعدادات', 'error');
      }
    },

    resetSettings: () => {
      try {
        Settings.resetSettings();
      } catch (err) {
        Logger.error('Error resetting settings:', err);
        Notification.show('خطأ في إعادة تعيين الإعدادات', 'error');
      }
    },

    closeSettings: () => {
      try {
        Settings.closeSettings();
      } catch (err) {
        Logger.error('Error closing settings:', err);
      }
    },

    sendQuickMessage: async (message) => {
      try {
        if (typeof message !== 'string' || !message.trim()) {
          throw new ValidationError('Invalid message', 'message');
        }
        const input = Utils.getElement('#messageInput');
        if (input) {
          input.value = SecurityUtils.sanitizeInput(message);
          await Chat.sendMessage();
        }
      } catch (err) {
        Logger.error('Error sending quick message:', err);
        Notification.show('خطأ في إرسال الرسالة', 'error');
      }
    },

    closeModal: () => {
      try {
        const modal = Utils.getElement('#imageModal');
        if (modal) modal.classList.remove('active');
      } catch (err) {
        Logger.error('Error closing modal:', err);
      }
    },

    insertEmoji: (emoji) => {
      try {
        if (typeof emoji !== 'string' || emoji.length === 0) {
          throw new ValidationError('Invalid emoji', 'emoji');
        }
        Chat.insertEmoji(emoji);
      } catch (err) {
        Logger.error('Error inserting emoji:', err);
      }
    }
  };

  // Secure function injection
  Object.entries(globalFunctions).forEach(([name, fn]) => {
    if (typeof window[name] !== 'function') {
      Object.defineProperty(window, name, {
        value: fn,
        writable: false,
        configurable: false,
        enumerable: true
      });
    }
  });

  // Initialize application
  document.addEventListener('DOMContentLoaded', () => {
    try {
      Logger.info('DOM loaded, initializing components...');

      // Initialize modules in correct order with safety checks
      if (typeof Settings.init === 'function') {
        Settings.init();
        Logger.debug('Settings initialized');
      }

      if (typeof Chat.init === 'function') {
        Chat.init();
        Logger.debug('Chat initialized');
      }

      if (typeof Modes.init === 'function') {
        Modes.init();
        Logger.debug('Modes initialized');
      }

      // Initialize other modules if their init methods exist
      if (typeof Lab.init === 'function') {
        Lab.init();
        Logger.debug('Lab initialized');
      }

      if (typeof Library.init === 'function') {
        Library.init();
        Logger.debug('Library initialized');
      }

      if (typeof Challenges.init === 'function') {
        Challenges.init();
        Logger.debug('Challenges initialized');
      }

      if (typeof Analytics.init === 'function') {
        Analytics.init();
        Logger.debug('Analytics initialized');
      }

      // Performance monitoring
      if ('performance' in window && 'PerformanceObserver' in window) {
        try {
          const observer = new PerformanceObserver((list) => {
            for (const entry of list.getEntries()) {
              if (entry.entryType === 'measure') {
                Logger.debug(`Performance: ${entry.name} - ${entry.duration}ms`);
              }
            }
          });
          observer.observe({ entryTypes: ['measure'] });
          Logger.debug('Performance monitoring initialized');
        } catch (perfErr) {
          Logger.warn('Performance monitoring failed:', perfErr);
        }
      }

      Logger.info('Nebras application initialized successfully');

      // Hide loading screen after successful initialization
      const loadingScreen = document.getElementById('loadingScreen');
      if (loadingScreen) {
        loadingScreen.style.opacity = '0';
        setTimeout(() => {
          loadingScreen.style.display = 'none';
          Logger.debug('Loading screen hidden');
        }, 500); // Smooth fade out
      }

      if (typeof Notification !== 'undefined' && Notification.show) {
        Notification.show('تم تحميل نبراس بنجاح', 'success');
      }

    } catch (err) {
      Logger.error('Error during initialization:', err);
      console.error('Critical error during Nebras initialization:', err);

      // Hide loading screen even on error
      const loadingScreen = document.getElementById('loadingScreen');
      if (loadingScreen) {
        loadingScreen.style.opacity = '0';
        setTimeout(() => {
          loadingScreen.style.display = 'none';
        }, 500);
      }

      // Fallback notification using console
      console.log('⚠️ تحذير: فشل في تهيئة بعض مكونات نبراس. قد لا تعمل بعض الميزات بشكل صحيح.');
    }
  });

  // Global error handling
  window.addEventListener('error', (event) => {
    Logger.error('Global error:', {
      message: event.message,
      source: event.filename,
      line: event.lineno,
      column: event.colno,
      error: event.error
    });
  });

  window.addEventListener('unhandledrejection', (event) => {
    Logger.error('Unhandled promise rejection:', event.reason);
  });

})();

/** تحسينات تقنية قوية إضافية */
(function enhanceTechnicalSecurity() {
  'use strict';
  // جعل الكائنات العامة غير قابلة للكتابة
  [
    'Utils', 'Storage', 'Modes', 'AI', 'Lab', 'Library', 'Challenges', 'Analytics', 'Settings', 'Chat'
  ].forEach(function(name) {
    if (window[name] && typeof window[name] === 'object') {
      Object.freeze(window[name]);
      Object.defineProperty(window, name, { writable: false, configurable: false });
    }
  });
  // تحسين إضافي: منع تكرار مراقبة الأخطاء
  if (!window._nebrasErrorHandlerInjected) {
    window._nebrasErrorHandlerInjected = true;
    window.onerror = function(message, source, lineno, colno, error) {
      try {
        const errorLog = Storage.get(CONFIG.storage.keys.errorLogs, []);
        errorLog.push({
          message, source, lineno, colno, error: error ? error.stack : '', timestamp: new Date().toISOString()
        });
        Storage.set(CONFIG.storage.keys.errorLogs, errorLog);
      } catch(e) {}
    };
  }
  // تحسين إضافي: حماية الكائنات العامة عبر Object.seal
  [
    'Utils', 'Storage', 'Modes', 'AI', 'Lab', 'Library', 'Challenges', 'Analytics', 'Settings', 'Chat'
  ].forEach(function(name) {
    if (window[name] && typeof window[name] === 'object') {
      Object.seal(window[name]);
    }
  });
  // تحسين إضافي: منع تكرار مراقبة الذاكرة
  if (!window._nebrasMemoryMonitorInjected && window.performance && window.performance.memory && document.getElementById('analyticsMemory')) {
    window._nebrasMemoryMonitorInjected = true;
    setInterval(function() {
      const mem = window.performance.memory;
      document.getElementById('analyticsMemory').textContent =
        `Memory: ${(mem.usedJSHeapSize/1048576).toFixed(1)}MB / ${(mem.totalJSHeapSize/1048576).toFixed(1)}MB`;
    }, 2000);
  }
  // نهاية دالة الحماية التقنية
})();



// نهاية دالة الحماية التقنية
})();
