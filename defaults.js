(function (root) {
  'use strict';

  const STORAGE_KEY = 'gmah_settings_v1';
  const STATS_KEY = 'gmah_stats_v1';
  const CHAT_OVERRIDES_KEY = 'gmah_chat_overrides_v1';
  const SETTINGS_VERSION = 12;
  const MAX_CHAT_OVERRIDES = 100;
  const GITHUB_REPO_URL = 'https://github.com/ngiken/KenEasy-Gemini-MCP-Auto-Helper';

  const ANTI_BOT_KEYWORDS = [
    '流量有異常情況',
    '流量有異常',
    '異常流量',
    '系統偵測到您的電腦網路',
    '偵測到您的電腦網路送出的流量',
    '我不是機器人',
    '進行人機驗證',
    '人機驗證',
    '检测到您的计算机网络中存在异常流量',
    '检测到您的计算机网络',
    '异常流量',
    '流量异常',
    '我不是机器人',
    '人机验证',
    'unusual traffic',
    'detected unusual traffic',
    'our systems have detected unusual traffic',
    'automated queries',
    'not a robot',
    'verify you are human',
    '異常なトラフィック',
    'トラフィックが検出されました',
    'ロボットではありません',
    '自動化されたクエリ'
  ];

  const CHAT_OVERRIDE_KEYS = [
    'enabled',
    'autoAllow',
    'autoContinue',
    'backgroundMode',
    'silentAudioKeepalive',
    'stallAlertEnabled',
    'stallAutoRecoverEnabled',
    'modelLockEnabled',
    'autoBranchOnRepeatedError'
  ];

  const CHAT_STRING_OVERRIDE_KEYS = [
    'preferredModel',
    'preferredThinkingLevel'
  ];

  const MODEL_PRESETS = [
    'Auto',
    '4 Hydrogen',
    '4 Neon',
    '4 Carbon',
    '4 Argon'
  ];

  const THINKING_LEVEL_PRESETS = [
    'Low',
    'Medium',
    'High',
    'XHigh'
  ];

  const THINKING_LEVEL_ALIAS_GROUPS = [
    ['low', '低', '低思考', '轻度思考', '輕度思考', '低レベル'],
    ['medium', 'med', '中', '中等', '中思考', '标准思考', '標準思考', '標準'],
    ['high', '高', '高思考', '深度思考', '高レベル'],
    ['xhigh', 'x-high', 'extra high', 'max', '最高', '极高', '極高', '超高', '最大']
  ];

  const MODEL_ALIAS_GROUPS = [
    ['auto', '自动', '自動', 'オート'],
    ['fast', '快速', '高速', '极速', '極速'],
    ['thinking', '思考', '思考模式', '思考モード', '深度思考', '推理'],
    ['pro', '专业版', '專業版'],
    ['4 hydrogen', 'gemini 4 hydrogen', 'hydrogen'],
    ['4 neon', 'gemini 4 neon', 'neon'],
    ['4 argon', 'gemini 4 argon', 'argon'],
    ['4 carbon', 'gemini 4 carbon', 'carbon']
  ];

  const MODEL_NON_MODEL_DESCRIPTION_KEYWORDS = [
    'deep analyze',
    'deep analysis',
    'deeper analysis',
    'deep research',
    'everyday help',
    'help with everyday tasks',
    'all-around help',
    'fast all-around',
    'code & complex work',
    'complex work',
    'complex math',
    'guided learning',
    'create image',
    'create video',
    'temporary chat',
    'canvas',
    'thinking level',
    'thinking effort',
    'reasoning level',
    'reasoning effort',
    'desktop commander',
    'desktop composer',
    'mcp',
    'mcp server',
    'google workspace',
    'google drive',
    'google docs',
    'google maps',
    'youtube',
    'storybook',
    'extensions',
    'connector',
    'connectors',
    'tools',
    '连接器',
    '連接器',
    '扩展程序',
    '擴充功能',
    '桌面命令',
    '深度分析',
    '深度研究',
    '日常帮助',
    '日常幫助',
    '代码与复杂任务',
    '代碼與複雜任務',
    '复杂任务',
    '複雜任務',
    '快速全能',
    '临时对话',
    '臨時對話',
    '思考等级',
    '思考等級',
    '思考程度',
    '思考深度',
    '思考レベル'
  ];

  const REMOVED_PHANTOM_MODELS = new Set([
    '4 oxygen',
    'gemini 4 oxygen',
    'oxygen',
    '3.5 flash-lite',
    'gemini 3.5 flash-lite',
    'flash-lite'
  ]);

  const KEYWORD_GROUPS = [
    {
      id: 'continueKeywords',
      customKey: 'customContinueKeywords',
      labelKey: 'kwGroupContinue',
      descKey: 'kwGroupContinueDesc',
      placeholderKey: 'phCustomCont'
    },
    {
      id: 'alwaysAllowKeywords',
      customKey: 'customAlwaysAllowKeywords',
      labelKey: 'kwGroupAllow',
      descKey: 'kwGroupAllowDesc',
      placeholderKey: 'phCustomAllow'
    },
    {
      id: 'completionCueKeywords',
      customKey: 'customCompletionCueKeywords',
      labelKey: 'kwGroupCompletion',
      descKey: 'kwGroupCompletionDesc',
      placeholderKey: 'phCustomCompletion'
    },
    {
      id: 'truncationCueKeywords',
      customKey: 'customTruncationCueKeywords',
      labelKey: 'kwGroupTruncation',
      descKey: 'kwGroupTruncationDesc',
      placeholderKey: 'phCustomTruncation'
    },
    {
      id: 'quotaErrorKeywords',
      customKey: 'customQuotaErrorKeywords',
      labelKey: 'kwGroupQuota',
      descKey: 'kwGroupQuotaDesc',
      placeholderKey: 'phCustomQuota'
    }
  ];

  const SUPPORTED_LANGUAGES = ['zh-CN', 'zh-TW', 'en', 'ja'];
  const SUPPORTED_THEMES = ['dark', 'light'];

  const DEFAULT_SETTINGS = {
    settingsVersion: SETTINGS_VERSION,
    language: 'zh-CN',
    theme: 'dark',
    enabled: true,
    autoAllow: true,
    preferAlwaysAllow: true,
    fallbackSingleAllow: true,
    autoContinue: true,
    backgroundMode: true,
    preventTabDiscard: true,
    silentAudioKeepalive: false,
    onboardingCompleted: false,
    showHud: true,
    hudMinimized: false,

    // 6-layer anti-quota-burn circuit breaker defaults
    maxContinuesPerTask: 10,
    dailyContinueLimit: 0, // 0 = unlimited (theoretically no daily cap, user can still set a positive cap)
    continueCooldownMs: 4000,
    allowCooldownMs: 600,
    idleSettleMs: 1800,
    stopOnCompletionCues: true,
    stopOnStagnantOutput: true,
    stopOnQuotaOrError: true,

    // Connection / stall timeout desktop notification defaults
    stallAlertEnabled: true,
    stallAlertMinutes: 5,

    // Connection / stall auto-recovery defaults (auto stop + send reconnect prompt)
    stallAutoRecoverEnabled: true,
    stallAutoRecoverMinutes: 5,
    stallAutoRecoverPrompt: '继续，刚才mcp连接断开了',
    maxStallRecoveriesPerTask: 3,

    // Auto-type fallback when Gemini forgets to render the bottom-right recommended reply chip
    autoTypeContinueWhenNoChip: true,
    missingChipContinueDelayMs: 4000,
    missingChipContinuePrompt: '继续',

    // Transient UI / server / MCP error auto-recovery & optional >10 auto-branch
    autoErrorRecoverEnabled: true,
    autoBranchOnRepeatedError: false, // Opt-in: must be explicitly enabled by user
    errorBranchThreshold: 10, // Only branch after strictly > 10 consecutive failed error retries
    maxErrorBranchesPerTask: 2,
    errorRecoverCooldownMs: 3500,

    // Human-like pacing / anti-throttling protection (randomized delays + natural typing + burst governor)
    humanPacingEnabled: true,

    // Default model lock, thinking level & auto-switch guard (enabled by default; records user's chosen model automatically)
    modelLockEnabled: true,
    preferredModel: '',
    preferredThinkingLevel: '',
    disabledDefaultKeywords: [],
    deletedDefaultKeywords: [],
    maxModelSwitchRetries: 3,
    stopOnModelUnavailable: true,

    // Keyword lists
    alwaysAllowKeywords: [
      '始终允许',
      '一律允许',
      '总是允许',
      '永远允许',
      '始終允許',
      '一律允許',
      '總是允許',
      '永遠允許',
      '在此对话中始终允许',
      '在此對話中始終允許',
      '在此对话中总是允许',
      '在此對話中總是允許',
      '在此对话中一律允许',
      '在此對話中一律允許',
      '在此对话中允许',
      '在此對話中允許',
      '在此会话中始终允许',
      '本次会话始终允许',
      '本次对话始终允许',
      '本次對話始終允許',
      '始终允许此工具',
      '始終允許此工具',
      '始终允许此操作',
      '始終允許此操作',
      '始终允许此服务器',
      '始終允許此伺服器',
      '始终允许该工具',
      '始终允许此 mcp',
      '始终允许所有',
      '始終允許所有',
      '允许所有',
      '允許所有',
      '始终运行',
      '始終執行',
      '始终批准',
      '始終批准',
      '始终同意',
      '始終同意',
      '总是同意',
      '總是同意',
      'always allow',
      'always allow this tool',
      'always allow this action',
      'always allow this server',
      'always allow for this chat',
      'always allow in this chat',
      'always allow for this conversation',
      'always allow in this conversation',
      'always allow for this session',
      'always allow in this session',
      'always allow for this workspace',
      'always allow all',
      'always allow from',
      'always allow mcp',
      'always allow this mcp',
      'allow always',
      'allow always for this chat',
      'allow for all tools',
      'allow for this chat',
      'allow in this chat',
      'allow for this conversation',
      'allow in this conversation',
      'allow for this session',
      'allow in this session',
      'allow all in this chat',
      'allow all for this chat',
      'allow all for this conversation',
      'allow all tools',
      'allow all',
      'always run',
      'always approve',
      'always permit',
      'always accept',
      'yes, always allow',
      'yes, allow all',
      '永久允許',
      '長久允許',
      '常に許可',
      'このチャットで常に許可',
      'この会話で常に許可',
      'このセッションで常に許可',
      'このツールを常に許可',
      'すべて許可',
      '全て許可',
      '常に承認',
      '常に同意'
    ],
    singleAllowKeywords: [
      '允许',
      '允许一次',
      '仅允许一次',
      '本次允许',
      '仅本次允许',
      '此次允许',
      '允许本次',
      '允许运行',
      '允许执行',
      '允许此工具',
      '确认允许',
      '允許',
      '允許一次',
      '僅允許一次',
      '本次允許',
      '僅本次允許',
      '此次允許',
      '允許本次',
      '允許執行',
      '允許此工具',
      '確認允許',
      '今次允許',
      '只允許今次',
      '允許這一次',
      '容許',
      '批准',
      '同意',
      'allow',
      'allow once',
      'allow this time',
      'allow just once',
      'allow for this turn',
      'allow this tool',
      'allow this action',
      'approve',
      'approve once',
      'accept',
      'accept once',
      'permit',
      'allow tool',
      'run tool',
      'run this tool',
      'run once',
      '許可',
      '1回のみ許可',
      '今回のみ許可',
      '今回だけ許可',
      'この操作を許可',
      'ツールを実行',
      '承認'
    ],
    continueKeywords: [
      '继续',
      '继续生成',
      '继续执行',
      '继续完成',
      '继续输出',
      '继续处理',
      '继续运行',
      '继续操作',
      '继续回复',
      '继续回答',
      '继续写',
      '继续下去',
      '继续吧',
      '继续下一步',
      '点击继续',
      '请继续',
      '好，继续',
      '好的，继续',
      '是',
      '是的',
      '好',
      '好的',
      '确认',
      '确定',
      '开始执行',
      '立即执行',
      '马上执行',
      '繼續',
      '繼續生成',
      '繼續執行',
      '繼續完成',
      '繼續輸出',
      '繼續處理',
      '繼續運行',
      '繼續操作',
      '繼續回覆',
      '繼續回答',
      '繼續寫',
      '繼續下去',
      '繼續吧',
      '繼續下一步',
      '點擊繼續',
      '請繼續',
      '接續',
      '接續生成',
      '接續執行',
      '接續輸出',
      '接續回答',
      '接續處理',
      '接著',
      '接著寫',
      '接著說',
      '接着',
      '接着写',
      '接着说',
      '好，繼續',
      '好的，繼續',
      '確認',
      '確定',
      '開始執行',
      '立即執行',
      '馬上執行',
      '係',
      '係呀',
      '好呀',
      '唔該繼續',
      'yes',
      'yes, continue',
      'yes, proceed',
      'yes, go ahead',
      'confirm',
      'proceed',
      'go ahead',
      'continue',
      'continue please',
      'continue generating',
      'continue generation',
      'continue response',
      'continue writing',
      'continue output',
      'continue working',
      'continue task',
      'click to continue',
      'keep going',
      'keep writing',
      'keep responding',
      'continue answering',
      'continue reply',
      'resume',
      '続ける',
      '続けて',
      '続行',
      '続行する',
      '生成を続ける',
      '回答を続ける',
      '処理を続行',
      'はい',
      'はい、続けて',
      'いいよ',
      'クリックして続行'
    ],
    customAlwaysAllowKeywords: [],
    customContinueKeywords: [],
    customCompletionCueKeywords: [],
    customTruncationCueKeywords: [],
    customQuotaErrorKeywords: [],

    // Safety exclusion keywords (never click elements containing these)
    denyBlacklistKeywords: [
      '拒绝',
      '拒絕',
      '不允许',
      '不允許',
      '不要',
      '取消',
      '停止',
      '终止',
      '終止',
      '删除',
      '刪除',
      '移除',
      '清空',
      '退出',
      '登出',
      '关闭',
      '關閉',
      '重置',
      'deny',
      'disallow',
      "don't allow",
      'never allow',
      'reject',
      'cancel',
      'stop',
      'delete',
      'remove',
      'decline',
      'dismiss',
      'close',
      'sign out',
      'log out',
      'report',
      '拒否',
      '許可しない',
      '不許可',
      'キャンセル',
      '中止',
      '削除',
      '閉じる',
      'ログアウト',
      'リセット',
      '報告'
    ],

    // Completion cues: if latest reply signals task finished without truncation, pause auto-continue
    completionCueKeywords: [
      '全部完成',
      '已完成所有',
      '所有步骤已完成',
      '任务已完成',
      '全部测试通过',
      '所有测试均已通过',
      '已全部完成',
      'everything is complete',
      'all tasks completed',
      'all steps completed',
      'all tests passed',
      'task completed',
      'work is complete',
      'すべて完了',
      'すべてのタスクが完了',
      'すべてのステップが完了',
      '作業が完了',
      'テストがすべて合格'
    ],

    // Truncation cues: overrides completion cue if the reply explicitly says it was cut off
    truncationCueKeywords: [
      '点击继续',
      '點擊繼續',
      '输入继续',
      '已达单次',
      '本轮工具调用次数已达上限',
      '本輪工具調用次數已達上限',
      '工具调用次数已达上限',
      '工具調用次數已達上限',
      'tool call limit reached for this turn',
      'ツール呼び出し回数の上限に達しました',
      '输出上限',
      '輸出上限',
      '未完待续',
      '继续生成',
      'continue generating',
      'click continue',
      'hit the limit',
      'output limit',
      '続行をクリック',
      '出力上限',
      '文字数制限',
      '生成を続ける'
    ],

    // Hard quota / rate-limit / anti-bot cues: immediately trip circuit breaker (never spam-retry)
    quotaErrorKeywords: [
      'reached your limit',
      'usage limit',
      'usage cap',
      'limit reached',
      'rate limit',
      'quota exceeded',
      'too many requests',
      'try again later',
      'unusual traffic',
      'detected unusual traffic',
      'automated queries',
      'not a robot',
      'verify you are human',
      '额度已用完',
      '額度已用完',
      '已达上限',
      '已達上限',
      '达到使用上限',
      '配额已用完',
      '配額已用完',
      '超出配额',
      '超出配額',
      '配额不足',
      '配額不足',
      '请求过于频繁',
      '請求過於頻繁',
      '稍后再试',
      '稍後再試',
      '异常流量',
      '流量异常',
      '異常流量',
      '流量有異常情況',
      '流量有異常',
      '系統偵測到您的電腦網路',
      '检测到您的计算机网络',
      '我不是机器人',
      '我不是機器人',
      '人机验证',
      '人機驗證',
      '上限に達しました',
      '利用制限',
      'リクエストが多すぎます',
      'しばらくしてから',
      '異常なトラフィック',
      'ロボットではありません'
    ],

    // Recoverable transient UI / network / MCP / server error cues: auto-retry & optionally auto-branch after >10 failures
    transientErrorKeywords: [
      'something went wrong',
      'an error occurred',
      'error occurred',
      'encountered an error',
      'couldn\'t load',
      'could not load',
      'failed to load',
      'failed to generate',
      'failed to fetch',
      'failed to connect',
      'unable to process',
      'unable to complete',
      'network error',
      'connection lost',
      'connection error',
      'connection failed',
      'disconnected',
      'stream interrupted',
      'response interrupted',
      'request timed out',
      'timed out',
      'internal error',
      'server error',
      'service unavailable',
      'temporarily unavailable',
      'mcp error',
      'tool error',
      'tool execution failed',
      'error calling tool',
      'error running tool',
      '出了点问题',
      '出了點問題',
      '发生错误',
      '發生錯誤',
      '出现错误',
      '出現錯誤',
      '加载失败',
      '載入失敗',
      '生成失败',
      '生成失敗',
      '生成回复时出错',
      '生成回覆時出錯',
      '请求失败',
      '請求失敗',
      '请求出错',
      '請求出錯',
      '网络错误',
      '網路錯誤',
      '网络连接中断',
      '網路連線中斷',
      '连接断开',
      '連接斷開',
      '连接失败',
      '連接失敗',
      '请求超时',
      '請求逾時',
      '服务器错误',
      '伺服器錯誤',
      '工具调用失败',
      '工具調用失敗',
      '工具执行失败',
      '工具執行失敗',
      '問題が発生しました',
      'エラーが発生しました',
      '読み込みに失敗',
      '接続が切断されました',
      'ネットワークエラー',
      'サーバーエラー',
      'タイムアウトしました'
    ]
  };

  const UI_I18N = {
    'zh-CN': {
      langLabel: '简体',
      hudTitle: 'MCP 助手',
      betaBadge: '4.1.0',
      betaBadgeTitle: '正式发布版 (4.1.0)',
      hudTitleTip: '按住左键拖拽 · 点击标题折叠展开 · 4.1.0',
      minBtnTitle: '最小化 / 展开',
      themeToggleToLight: '切换浅色模式',
      themeToggleToDark: '切换深色模式',
      langCycleTip: '切换语言 (简/繁/EN/日)',
      hudRowMaster: '插件状态',
      hudRowAllow: '自动始终允许',
      hudRowContinue: '自动点击继续',
      hudRowBackground: '后台切屏运行',
      hudRowNotif: '桌面通知',
      hudRowStallRecover: '超时自动续接',
      stateRunning: '运行中',
      statePaused: '已暂停',
      stateOn: '已开启',
      stateOff: '已关闭',
      stateForeground: '仅前台',
      notifPillEnableTip: '点击开启连接超时桌面通知',
      notifPillDisableTip: '点击关闭连接超时桌面通知',
      stallRecoverPillEnableTip: '点击开启：连接超时自动终止并发送「继续」',
      stallRecoverPillDisableTip: '点击关闭：连接超时自动终止并发送「继续」',
      btnForceRecover: '立即续接',
      btnForceRecoverTip: '立即终止当前对话并自动发送「{prompt}」',
      popupBtnForceRecover: '⚡ 立即终止并发送续接文字',
      toastForceRecoverSent: '⚡ 已触发立即终止并发送续接指令',
      toastForceRecoverNoTarget: '当前页面未检测到可操作的停止按钮或输入框',
      hudWaitElapsed: '⏳ 已等待 {elapsed} / 阈值 {limit}分钟',
      hudWaitConnecting: '⏳ {label} · 已等 {elapsed} / {limit}分钟',
      hudWaitElapsedNoLimit: '⏳ 等待响应中 · 已等待 {elapsed}',
      hudWaitConnectingNoLimit: '⏳ {label} · 已等 {elapsed}',
      hudStatusForceStopping: '⚡ 手动触发：正在终止对话并准备发送「{prompt}」...',
      logForceRecoverStop: '⚡ 用户手动触发：已终止当前对话，准备自动发送「{prompt}」',
      logForceRecoverDirect: '⚡ 用户手动触发：未检测到停止按钮，直接自动发送「{prompt}」',
      logForceRecoverSent: '⚡ 手动续接完成：已自动发送「{prompt}」',
      logForceRecoverNoTarget: '⚠️ 未检测到停止按钮或输入框，无法立即终止并发送',
      liveWaiting: '等待 {elapsed}',
      btnEmergency: '紧急停止',
      btnResetBreaker: '解除熔断',
      btnInspect: '探测按钮',
      btnDetailedSettings: '详细设置',
      btnDetailedSettingsTip: '打开右上角完整设置面板',
      btnLogs: '日志',
      hudInit: '初始化中...',
      hudCounts: '本页允许 {allow} · 本次继续 {task}/{max} · 本页继续 {daily}/{cap}',
      hudStatusBreaker: '熔断: {reason}',
      hudStatusPaused: '已暂停监控',
      hudStatusStallFallback: '⚠️ 连接超时无进展',
      hudStatusGenerating: 'Gemini 输出中（等待完成后检测继续）',
      hudStatusMonitoring: '监控中',
      hudStatusNonChat: '当前非对话页（待机保护中）',
      hudStatusClickedAllow: '已自动点击「{label}」',
      hudStatusClickedContinue: '已点击继续 ({task}/{max})',
      hudStatusRetryClick: '后台重试点击「{label}」({attempt}/{max})',
      hudStatusSkippedCompletion: '检测到完工信号「{cue}」，已跳过继续',
      hudStatusStallMinutes: '⚠️ 连接/等待已超过 {mins} 分钟无进展',
      hudStatusStallStopping: '🔄 连接超时 {mins} 分钟，正在终止对话...',
      hudStatusStallTyping: '✍️ 正在拟人输入「{prompt}」...',
      hudStatusStallPacing: '⏳ 拟人防降速停顿中，即将发送「{prompt}」...',
      hudStatusStallSending: '🔄 正在自动发送「{prompt}」恢复对话...',
      hudStatusStallRecovered: '🔄 已自动终止并发送「{prompt}」 ({count}/{max})',
      breakerReasonEmergency: '用户手动紧急停止',
      breakerReasonTaskLimit: '已达单次任务继续上限 ({task}/{max})',
      breakerReasonDailyLimit: '已达今日继续总上限 ({daily}/{cap})',
      breakerReasonQuotaError: '检测到额度/错误提示（「{kw}」）',
      breakerReasonStagnant: '连续输出无新进展，疑似死循环',
      logsEmpty: '暂无操作记录',
      logsClearBtn: '清空',
      inspectRefreshBtn: '刷新',
      inspectFound: '发现 {count} 个可见按钮（点击添加到规则）：',
      inspectNone: '当前页面未发现可点击按钮',
      inspectAddAllow: '+允许词',
      inspectAddedAllow: '已加允许 ✓',
      inspectAddCont: '+继续词',
      inspectAddedCont: '已加继续 ✓',
      logReady: '🚀 Gemini MCP Auto Helper 4.1.0 已就绪',
      logClickedAllow: '✅ 自动点击[{tag}]：「{label}」',
      logRetriedAllow: '🔁 后台重试点击允许：「{label}」 ({attempt}/{max})',
      logClickedContinue: '▶️ 自动点击继续：「{label}」 ({task}/{max})',
      logRetriedContinue: '🔁 后台重试点击继续：「{label}」 ({attempt}/{max})',
      logSkippedCompletion: '🛡️ 检测到完工信号「{cue}」，跳过点击「{label}」',
      logBreakerTripped: '🛑 熔断触发: {reason}',
      logBreakerCleared: '✅ 已解除熔断并重置本次任务计数',
      logPromptReset: '💬 检测到用户发送新指令，本次继续计数已归零',
      logPromptClearBreaker: '检测到新消息，自动重置单次任务继续计数',
      logChatChangedClearBreaker: '已切换对话，自动重置熔断状态',
      logDailyReset: '新的一天已自动重置每日额度计数',
      logLimitClearDaily: '今日计数已清零或上限已放开，自动解除每日熔断',
      logLimitClearTask: '单次任务上限已提高，自动解除任务熔断',
      logStallTriggered: '🔔 检测到连接/等待连续超过 {mins} 分钟无新进展，已发送桌面通知',
      logStallRecovered: '✅ 连接/生成已恢复正常，已清除超时提醒',
      logStallProgress: '✅ 检测到新输出进展，已清除连接超时提醒',
      logStallRecoverStop: '🔄 连接/等待已超时 {mins} 分钟，自动终止当前对话并准备发送「{prompt}」',
      logStallRecoverConfirmCancel: '🛑 检测到取消生成确认弹窗，自动点击「{label}」',
      logStallRecoverDirect: '🔄 连接/等待已超时 {mins} 分钟，未检测到停止按钮，直接自动发送「{prompt}」',
      logStallRecoverSent: '🔄 超时自动恢复完成：已发送「{prompt}」 ({count}/{max})',
      logStallRecoverDraftSkip: '⚠️ 输入框已有未发送内容，已跳过超时自动发送「{prompt}」',
      logStallRecoverFailed: '⚠️ 超时自动恢复未能完成（未找到输入框或停止未生效），请手动检查',
      logStallRecoverLimit: '⚠️ 已达单次任务超时自动恢复上限 ({count}/{max})，停止自动重试',
      logStallRecoverOn: '🔄 连接超时自动终止并继续已开启',
      logStallRecoverOff: '🔄 连接超时自动终止并继续已关闭',
      logAddedAllowKw: '➕ 已添加自定义允许词：「{text}」',
      logAddedContKw: '➕ 已添加自定义继续词：「{text}」',
      tagAlwaysAllow: '始终允许',
      tagSingleAllow: '允许',
      popupTitle: 'Gemini MCP 助手',
      popupSubtitle: '后台自动允许 · 无推荐自动续接 · 预设模型锁定',
      popupBetaNotice: '✅ 正式发布版 (4.1.0)',
      popupMasterTitle: '总开关',
      popupThemeLight: '☀️ 浅色模式',
      popupThemeDark: '🌙 深色模式',
      popupStatAllow: '今日允许',
      popupStatContinue: '今日继续',
      popupStatLive: '当前状态',
      livePending: '待检测',
      liveNeedsReload: '请刷新 Gemini',
      liveNoTab: '未打开 Gemini',
      liveTripped: '已熔断',
      livePaused: '已暂停',
      liveStall: '连接超时',
      liveStandby: '非对话待机',
      liveBgReady: '后台就绪',
      liveMonitoring: '监控中',
      secCore: '核心自动化',
      lblAutoAllow: '自动点击 MCP「始终允许」',
      lblPreferAlways: '优先选择「始终允许」（推荐）',
      lblFallbackSingle: '无始终允许时回退点「允许一次」',
      lblAutoContinue: '自动点击下方「继续」按钮',
      lblBgMode: '后台静默运行（切屏 / 最小化不中断）',
      lblPreventDiscard: '防止 Chrome 休眠丢弃 Gemini 标签页',
      lblShowHud: '在 Gemini 页面显示悬浮窗',
      secBreaker: '防刷额度熔断保护',
      lblMaxTask: '单次任务继续上限',
      lblDailyCap: '每日继续总上限 (0=无上限)',
      lblCooldown: '继续冷却 (秒)',
      lblSettle: '输出停稳等待 (秒)',
      lblStopCompletion: '检测到「全部完成」等完工信号时跳过继续',
      lblStopStagnant: '输出无新进展 / 重复时自动熔断',
      lblStopQuota: '检测到限流 / 额度 / 报错提示时立刻熔断',
      lblHumanPacing: '拟人防降速节流（随机延迟 + 逐字输入，降低限流风险）',
      secNotif: '桌面通知提醒 (连接超时 / 卡死)',
      btnNotifOn: '桌面通知：开启',
      btnNotifOff: '桌面通知：关闭',
      lblStallEnable: '连接 / 卡死超时发送电脑桌面通知',
      lblStallMinutes: '连接超时提醒阈值 (分钟)',
      lblStallRecoverEnable: '超时卡住时自动终止对话并发送续接文字',
      lblStallRecoverMinutes: '自动终止续接阈值 (分钟)',
      lblStallRecoverMax: '单次任务最多自动恢复次数',
      lblStallRecoverPrompt: '自定义续接发送文字',
      phStallRecoverPrompt: '默认：继续，刚才mcp连接断开了',
      btnTestNotif: '测试通知',
      secCustom: '自定义匹配词（可选，换行或逗号分隔）',
      lblCustomAllow: '额外「始终允许」关键词',
      phCustomAllow: '例如：始终同意、允许此工具',
      lblCustomCont: '额外「继续」关键词',
      phCustomCont: '例如：继续下一步、接着写',
      btnResetStats: '清零计数',
      btnResetHudPos: '复位悬浮窗',
      btnDefaults: '恢复默认',
      btnSave: '保存设置',
      toastSaved: '设置已保存并同步到 Gemini 页面',
      toastSavedBtn: '已保存设置',
      toastEnabledOn: '已开启自动助手',
      toastEnabledOff: '已暂停自动助手',
      toastSynced: '开关已实时同步到 Gemini 页面',
      toastNotifOn: '已开启桌面通知提醒',
      toastNotifOff: '已关闭桌面通知提醒',
      toastThemeLight: '已切换为浅色（白昼）模式',
      toastThemeDark: '已切换为深色（夜间）模式',
      toastLangChanged: '界面语言已切换',
      toastHudPosReset: '已将悬浮窗重置回右下角默认位置',
      toastTestNotifUnsupported: '当前环境不支持发送桌面通知',
      toastTestNotifFailed: '通知发送失败，请检查系统与 Chrome 通知权限',
      toastTestNotifSent: '已发送测试桌面通知，请查看屏幕右下角',
      toastDefaultsRestored: '已恢复默认安全设置',
      toastEmergencySent: '已向 Gemini 标签页发送紧急停止指令',
      toastNeedsReload: '检测到 Gemini 页面，请先按 F5 刷新页面后重试',
      toastNoGeminiTab: '当前未检测到已打开的 Gemini 标签页',
      toastBreakerReset: '已解除熔断并重置本次任务计数',
      toastStatsReset: '今日统计计数已清零',
      bgNotifStallTitle: 'Gemini 连接已超过 {mins} 分钟',
      bgNotifStallMsg: '检测到该对话连续连接/等待超过 {mins} 分钟仍无新进展，点击此处立即切回对应标签页检查。',
      bgNotifTestTitle: 'KenEasy Gemini MCP 助手 · 桌面通知正常',
      bgNotifTestMsg: '当 Gemini 连接或等待超时无进展时，系统将弹出此类提醒，点击即可切回对应标签页。',
      bgNotifBreakerTitle: 'Gemini 自动助手已触发安全熔断',
      bgNotifBreakerMsg: '{reason}。点击此处切回对应 Gemini 标签页查看。',
      scopeChat: '本对话',
      scopeGlobal: '全局默认',
      scopeChatCustom: '本对话独立配置',
      scopeFollowGlobal: '跟随全局',
      scopeResetBtn: '恢复全局',
      scopeResetTip: '清除本对话独立开关并恢复跟随全局设置',
      scopeChatTip: '当前仅修改此对话的独立开关（不影响其他对话）',
      scopeGlobalTip: '当前修改全局默认开关（对未单独配置的对话生效）',
      chatLabelNew: '新对话',
      chatLabelId: '对话 #{id}',
      chatLabelGem: 'Gem · {id}',
      secCurrentChat: '当前对话独立控制',
      secGlobalSettings: '全局默认设置',
      chatEmergencyBtn: '仅停本对话',
      chatResumeBtn: '解除本对话',
      btnEmergencyAll: '停止全部对话',
      toastChatUpdated: '已更新当前对话的独立设置',
      toastChatReset: '当前对话已恢复跟随全局默认',
      toastEmergencyChatSent: '已单独紧急停止当前对话（其他对话不受影响）',
      toastEmergencyAllSent: '已向全部 Gemini 标签页发送紧急停止指令',
      logChatOverrideSet: '🎛️ 本对话独立设置：{key} -> {val}',
      logChatOverrideCleared: '↩️ 本对话已恢复跟随全局默认设置',
      logChatEmergencyRestored: '🛑 已恢复此对话的独立紧急停止状态',
      logMainWorldRetry: '⚡ 后台主世界点击升级：「{label}」 ({attempt}/{max})',
      chatNoActiveTab: '未检测到活动对话页',
      chatOverrideTag: '独立',
      chatEmergencyHint: '仅停止当前对话，不影响其他标签页或对话',
      lblChatEnabled: '本对话总开关',
      lblChatAllow: '自动始终允许',
      lblChatContinue: '自动点击继续',
      lblChatBackground: '后台 / 最小化运行',
      lblChatNotif: '桌面超时通知',
      lblChatRecover: '超时自动续接',
      lblChatModelLock: '锁定默认模型',
      hudRowModelLock: '默认模型',
      modelUnset: '未设置',
      modelUnknown: '未检测到',
      modelPickTip: '点击设置或探测默认模型',
      modelLockPillEnableTip: '点击开启：检测到模型偏离时自动切回默认模型',
      modelLockPillDisableTip: '点击关闭默认模型锁定',
      modelPanelCurrent: '当前模型：{current}',
      modelPanelTarget: '默认模型',
      modelPanelPlaceholder: '输入模型名（如 Pro / Thinking / 2.5 Pro）',
      modelPanelSaveBtn: '保存',
      modelPanelUseCurrentBtn: '设为当前',
      modelPanelDetectBtn: '探测列表',
      modelPanelSwitchNowBtn: '立即切回',
      modelPanelPresetsLabel: '快速选择：',
      modelPanelDetectedLabel: '页面探测到：',
      modelPanelMismatch: '⚠️ 当前模型与默认不一致',
      modelPanelMatched: '✓ 已匹配默认模型',
      hudStatusModelSwitching: '🔄 正在切换至默认模型「{model}」({attempt}/{max})...',
      hudStatusModelSwitched: '✅ 已切换至默认模型「{model}」',
      hudStatusModelChecking: '🔍 正在校验默认模型「{model}」...',
      hudStatusModelDeferredNarrow: '📐 窗口较窄，已暂缓模型校验（自动允许/继续正常）',
      hudStatusModelManualNarrowHidden: '📐 当前窗口过窄导致模型按钮已隐藏，请拉宽窗口后重试',
      breakerReasonModelNotFound: '模型列表中未找到默认模型「{model}」',
      breakerReasonModelDisabled: '默认模型「{model}」当前不可用/已达上限',
      breakerReasonModelNoSwitcher: '未找到可用的模型切换入口（目标：「{model}」）',
      breakerReasonModelReverted: '默认模型「{model}」反复被切回或无法保持使用',
      breakerReasonModelSwitchFailed: '多次尝试后仍无法切换至默认模型「{model}」',
      logModelMismatch: '⚠️ 检测到当前模型「{current}」≠ 默认模型「{model}」，准备自动切回',
      logModelSwitchOpen: '🔄 正在打开模型菜单尝试切换至「{model}」({attempt}/{max})',
      logModelSwitched: '✅ 已成功切换至默认模型：「{model}」',
      logModelVerified: '✅ 已校验当前模型为默认模型：「{model}」',
      logModelDisabled: '❌ 目标模型「{model}」不可用/已锁定：{reason}',
      logModelNotFound: '⚠️ 模型菜单中未找到「{model}」',
      logModelNoSwitcher: '⚠️ 页面未检测到可用的模型切换按钮（目标：「{model}」）',
      logModelDeferredNarrow: '📐 窗口较窄或正在缩放，模型切换按钮暂不可见，已暂缓模型校验（自动允许/继续正常可用）',
      logModelManualNarrowHidden: '📐 当前窗口过窄导致模型按钮已隐藏，请拉宽窗口后重试（目标：「{model}」）',
      logModelReverted: '⚠️ 模型被切回为「{current}」（期望「{model}」，已尝试 {attempt}/{max}）',
      logModelUnavailableWarn: '⚠️ 默认模型「{model}」暂不可用（{reason}），已延后重试',
      logModelLockOn: '🔒 默认模型锁定已开启',
      logModelLockOff: '🔓 默认模型锁定已关闭',
      logPreferredModelSet: '🎯 已设置默认模型为：「{model}」',
      logModelAutoRecorded: '🎯 检测到你选择了「{model}」，已自动记为默认模型（偏离将自动切回）',
      secModelLock: '默认模型锁定与自动切换',
      lblModelLockEnable: '启用默认模型锁定（偏离自动切回，不可用时报错停止）',
      lblPreferredModel: '默认工作模型（可点选预设或输入任意模型名）',
      phPreferredModel: '例如：Auto、4 Hydrogen、4 Neon、4 Carbon',
      lblThinkingLevel: '思考等级（Thinking Level）',
      phThinkingLevel: '例如：Low、Medium、High、XHigh',
      thinkingLevelAuto: '不限',
      thinkingLevelUnsupportedHint: '当前模型由系统自动决定思考深度，无需手动设定',
      toastThinkingLevelSet: '已设置思考等级为：{level}',
      toastThinkingLevelAuto: '已将思考等级设为不限（跟随默认）',
      toastThinkingLevelClamped: '「{model}」不支持更高思考等级，已自动调整为 {level}',
      logThinkingLevelSet: '🧠 已记录思考等级为：「{level}」',
      hudStatusThinkingSwitching: '🧠 正在切换思考等级为「{level}」...',
      hudRowThinkingLevel: '思考等级',
      lblDefaultKeywordsTitle: '内置默认关键词管理（可逐个关闭/恢复或删除）',
      lblDefaultKeywordsHint: '显示当前生效的内置关键词与自定义关键词；点击芯片即可关闭/恢复，点 × 可删除',
      btnRestoreDefaultKeywords: '恢复全部默认词',
      secKeywordManager: '检测关键词可视化管理',
      kwGroupContinue: '继续词',
      kwGroupContinueDesc: '识别右下角推荐按钮/快捷回复；点词条可关闭/恢复，点 × 可删除默认词',
      kwGroupAllow: '始终允许',
      kwGroupAllowDesc: '识别 MCP 工具授权弹窗中的「始终允许」按钮',
      kwGroupCompletion: '完工停止',
      kwGroupCompletionDesc: '回复出现以下词且无截断信号时，暂停自动继续',
      kwGroupTruncation: '截断续接',
      kwGroupTruncationDesc: '出现工具上限或截断提示时，优先触发自动续接',
      kwGroupQuota: '限流熔断',
      kwGroupQuotaDesc: '检测到限流或额度耗尽提示时，立即安全停止',
      phCustomCompletion: '例如：全部任务已结束、无需继续',
      phCustomTruncation: '例如：输出被截断、请回复继续',
      phCustomQuota: '例如：额度已用完、今日上限',
      kwSearchPlaceholder: '搜索/筛选当前分组关键词...',
      kwAddPlaceholder: '输入新关键词（回车添加）',
      kwAddBtn: '+ 添加',
      kwRestoreGroupBtn: '恢复本组默认词',
      kwCountSummary: '生效 {active} · 已关 {disabled} · 已删 {deleted} · 自定义 {custom}',
      kwChipDisableTip: '点击暂时关闭此默认词（保留可见，随时恢复）',
      kwChipEnableTip: '已关闭：点击重新启用此默认词',
      kwChipDeleteTip: '删除此关键词（默认词可一键恢复）',
      kwChipCustomTag: '自定义',
      kwEmptyList: '当前筛选下无匹配关键词',
      toastKeywordAdded: '已添加关键词：「{kw}」',
      toastKeywordDisabled: '已关闭默认词：「{kw}」',
      toastKeywordEnabled: '已重新启用默认词：「{kw}」',
      toastKeywordDeleted: '已删除关键词：「{kw}」',
      toastKeywordsRestored: '已恢复本组全部内置默认关键词',
      toastKeywordDuplicate: '关键词「{kw}」已存在',
      lblCurrentDetectedModel: '页面当前模型',
      lblModelMaxRetries: '切回失败重试上限',
      lblStopOnModelUnavailable: '目标模型不可用或反复被切回时立即报错停止',
      btnUseCurrentModel: '使用当前模型',
      btnDetectModels: '探测模型',
      btnSwitchModelNow: '🔄 立即切回',
      toastModelSetCurrent: '已将默认模型设为当前模型：「{model}」',
      toastModelNotDetected: '未能在当前页面检测到模型名称，请先打开 Gemini 对话页',
      toastModelDetectedCount: '已从页面探测到 {count} 个可选模型',
      toastModelSwitchTriggered: '已触发检测并切换至默认模型：「{model}」',
      toastModelNoTarget: '请先设置默认模型名称',
      toastModelNarrowHidden: '当前窗口过窄导致模型按钮已隐藏，请拉宽窗口后重试',
      bgNotifModelErrorTitle: 'Gemini 默认模型不可用，已报错停止',
      bgNotifModelErrorMsg: '{reason}。点击此处切回对应 Gemini 标签页处理。',
      liveModelError: '模型异常停止',
      secAdvanced: '高级与安全设置',
      lblAutoTypeContinueNoChip: 'AI 忘记弹出右下角推荐对话时自动输入「继续」',
      lblMissingChipDelay: '无推荐对话等待 (秒)',
      lblMissingChipPrompt: '无推荐对话时自动发送文字',
      phMissingChipPrompt: '默认：继续',
      hudStatusMissingChipWaiting: '⏳ 未见右下角推荐按钮，{sec}秒后自动发送「{prompt}」...',
      hudStatusMissingChipSent: '✍️ 无推荐按钮，已自动发送「{prompt}」({task}/{max})',
      logMissingChipSent: '✍️ 右下角未弹出推荐对话，已自动发送「{prompt}」 ({task}/{max})',
      logMissingChipDraftSkip: '⚠️ 输入框已有未发送内容，已跳过自动补发「{prompt}」',
      modelPresetHint: '直接点选预设模型（无需自动抓取，彻底避免乱码）',
      toastOpenPopupFallback: '已打开详细设置窗口',
      hudRowErrorBranch: '报错新分支',
      errorBranchPillEnableTip: '开启后：连续报错重试超过设定次数（默认10次）自动从此展开新分支继续',
      errorBranchPillDisableTip: '关闭超次自动展开新分支（超次后将熔断停止）',
      lblAutoErrorRecover: '自动检测异常报错并点击重试/加载键继续',
      lblAutoBranchOnError: '连续报错重试超过阈值时自动从此展开新分支继续',
      lblErrorBranchThreshold: '触发新分支连续报错阈值 (次)',
      lblMaxErrorBranches: '单次任务最多自动分支次数',
      lblChatErrorBranch: '超次报错新分支',
      hudStatusErrorRetrying: '🛠️ 检测到异常报错，正在自动重试 ({count}/{max})...',
      hudStatusErrorBranching: '🌿 连续报错超过 {max} 次，正在自动展开新分支继续...',
      hudStatusErrorBranched: '🌿 已展开新分支继续 ({branch}/{maxBranch})',
      logErrorDetectedRetry: '🛠️ 检测到异常报错（「{detail}」），自动点击重试/加载键 ({count}/{max})',
      logErrorDetectedContinue: '🛠️ 检测到异常报错（「{detail}」），自动解除并补发继续 ({count}/{max})',
      logErrorRecovered: '✅ 异常报错已恢复正常，报错重试计数已归零',
      logErrorBranchStart: '🌿 连续报错重试已超过 {max} 次，开始自动展开新分支继续...',
      logErrorBranchSuccess: '🌿 已通过「{method}」成功展开新分支继续 ({branch}/{maxBranch})',
      logErrorBranchFailed: '⚠️ 未能自动展开新分支，已安全停止并提醒',
      breakerReasonRepeatedError: '连续报错重试超过 {max} 次仍失败，已安全熔断停止',
      hudToastContinueTitle: '▶️ 已自动点击继续 ({task}/{max})',
      hudToastContinueDetail: '已点击「{label}」，正在等待 Gemini 继续输出',
      hudToastMissingChipTitle: '✍️ 已自动发送「{prompt}」({task}/{max})',
      hudToastMissingChipDetail: '未见推荐按钮，已自动输入并发送续接指令',
      hudToastAllowTitle: '✅ 已自动允许 MCP 权限',
      hudToastAllowDetail: '已自动点击「{label}」',
      hudToastModelLockOnTitle: '🔒 已开启「默认模型锁定」',
      hudToastModelLockOnDetail: '当前锁定「{model}」，若 Gemini 自动切换其他模型将自动切回',
      hudToastModelLockOnUnsetDetail: '暂未指定模型；点击下方预设或在 Gemini 菜单选择后自动锁定',
      hudToastModelLockOffTitle: '🔓 已关闭「默认模型锁定」',
      hudToastModelLockOffDetail: '暂停自动校验模型，不再自动切回',
      hudToastModelSetTitle: '🎯 默认模型已设为「{model}」',
      hudToastModelSetDetail: '模型锁定已生效，后续偏离时自动切回',
      hudToastModelAutoRecordedTitle: '🎯 已自动记住默认模型「{model}」',
      hudToastModelAutoRecordedDetail: '若 Gemini 后续自动切走将自动切回，可在悬浮窗随时修改',
      hudToastModelSwitchedTitle: '✅ 已自动切回默认模型「{model}」',
      hudToastModelSwitchedDetail: '模型已对齐，自动助手继续正常运行',
      hudToastModelNarrowTitle: '📐 窗口较窄，已暂缓模型校验',
      hudToastModelNarrowDetail: '自动允许与自动继续不受影响，拉宽窗口后自动恢复',
      hudToastErrorBranchOnTitle: '🌿 已开启「报错新分支」',
      hudToastErrorBranchOnDetail: '连续报错重试超过 {max} 次后，将自动从此展开新分支继续',
      hudToastErrorBranchOffTitle: '🌿 已关闭「报错新分支」',
      hudToastErrorBranchOffDetail: '连续报错超过 {max} 次后将安全停止，不再自动新建分支',
      hudToastErrorRetryTitle: '🛠️ 检测到报错，已自动重试 ({count}/{max})',
      hudToastErrorRetryDetail: '正在重新加载并尝试恢复当前回答',
      hudToastErrorBranchCreatedTitle: '🌿 已自动展开新分支继续 ({branch}/{maxBranch})',
      hudToastErrorBranchCreatedDetail: '连续报错超限，已通过「{method}」开启新分支',
      hudToastStallRecoverTitle: '🔄 连接卡顿已自动续接',
      hudToastStallRecoverDetail: '已自动发送「{prompt}」恢复任务',
      hudToastBreakerTitle: '🛑 已触发安全停止',
      hudToastBreakerDetail: '{reason}',
      hudToastToggleOnTitle: '✅ 已开启「{feature}」',
      hudToastToggleOffTitle: '⏸️ 已关闭「{feature}」',
      hudModelStateLockedMatch: '✓ 已锁定「{target}」· 页面当前：{current}',
      hudModelStateLockedMismatch: '⚠️ 锁定「{target}」≠ 页面当前「{current}」',
      hudModelStateNarrow: '📐 窄屏暂缓校验（目标：{target}）',
      hudModelStateUnset: '未指定默认模型（点选预设或在 Gemini 中选择）',
      hudRowSilentAudio: '静音防休眠',
      lblSilentAudioKeepalive: '静音保活音轨（防 Chrome 后台 5 分钟休眠/冻结，完全无声）',
      silentAudioPillEnableTip: '开启后播放无声 Web Audio 音轨，阻止 Chrome 后台冻结本标签页',
      silentAudioPillDisableTip: '点击关闭静音防休眠（标签页 🔊 图标会随即消失）',
      silentAudioWhyBtn: '? 为什么有音频',
      silentAudioWhyBtnShort: '?',
      silentAudioWhyTip: '为什么浏览器标签页会出现 🔊 图标？（点此查看）',
      silentAudioWhyTitle: '🔊 为什么标签页会显示 🔊 图标？',
      silentAudioWhyLead: '这是 Chrome 后台防休眠保活机制，全程完全无声。',
      silentAudioWhyBody1: 'Chrome 会自动冻结切到后台超过 5 分钟的普通网页，导致 Gemini 暂停。正在播放音频的标签页不会被冻结。',
      silentAudioWhyBody2: '开启后插件会通过 Web Audio 播放人耳听不到的极低电平无声音轨，不影响听歌看视频；关闭开关或离开页面即停止，🔊 图标随即消失。',
      silentAudioStateActive: '🔊 无声保活',
      silentAudioStateWaiting: '⏳ 点页激活',
      silentAudioStateOff: '已关闭',
      silentAudioStateUnsupported: '不支持',
      silentAudioToggleOnBtn: '🔊 开启静音防休眠',
      silentAudioToggleOffBtn: '🔇 关闭静音防休眠',
      silentAudioGotItBtn: '知道了',
      hudToastSilentAudioOnTitle: '🔊 已开启「静音防休眠」',
      hudToastSilentAudioOnDetail: '已启动无声保活音轨，切屏或后台时此对话不会被 Chrome 冻结',
      hudToastSilentAudioWaitingDetail: '已开启，点击页面任意处即可激活无声保活音轨',
      hudToastSilentAudioOffTitle: '🔇 已关闭「静音防休眠」',
      hudToastSilentAudioOffDetail: '无声保活音轨已停止，标签页 🔊 图标会随即消失',
      logSilentAudioOn: '🔊 静音保活音轨已启动（防 Chrome 后台冻结）',
      logSilentAudioWaiting: '⏳ 静音保活已开启，点击页面任意处后自动激活',
      logSilentAudioOff: '🔇 静音保活音轨已停止',
      guideBtnTitle: '打开极简上手教程',
      guideBtnLabel: '📖 教程',
      guideHeaderTitle: '✨ 10 秒上手',
      guideStepIndicator: '第 {step} / {total} 步',
      guideSkipBtn: '跳过 Skip',
      guideNextBtn: '下一步 →',
      guideDoneBtn: '开始使用 ✓',
      guideStep1Title: '1. 自动允许 & 自动继续',
      guideStep1Body: 'MCP 授权弹窗和「继续」按钮会自动点，不用盯着屏幕。',
      guideStep2Title: '2. 区分「本对话」与「全局默认」',
      guideStep2Body: '点顶部「本对话」只改当前窗口，切到「全局默认」才改全部对话。',
      guideStep3Title: '3. 🔊 静音防休眠（推荐）',
      guideStep3Body: '切屏 5 分钟怕被 Chrome 冻结？开启下方无声保活，后台也能一直跑。',
      guideStep4Title: '4. 随时暂停或微调',
      guideStep4Body: '点「插件状态」可一键暂停，点「⚙ 详细设置」调整更多选项。',
      guideSkipAudioBannerTitle: '💡 切屏怕停住？推荐开启「🔊 静音防休眠」',
      guideSkipAudioBannerBody: '开启后播放完全无声的保活音轨，防止 Chrome 后台 5 分钟冻结本对话。',
      guideSkipAudioEnableBtn: '🔊 开启静音防休眠',
      guideSkipAudioAlreadyOnBtn: '✓ 已开启，知道了',
      guideSkipAudioDismissBtn: '暂不开启',
      githubBtnLabel: 'GitHub',
      githubBtnShort: 'GH',
      githubBtnTitle: '打开 GitHub 项目主页',
      breakerReasonAntiBot: '检测到 Google 异常流量 / 人机验证，已立即停机保护，请稍后手动验证再继续',
      hudStatusHumanPacingWait: '🛡️ 拟人防风控等待中 ({secs}s)...',
      logAntiBotTripped: '🛡️ 检测到异常流量 / 人机验证（「{kw}」），已立即停止自动化'
    },
    'zh-TW': {
      langLabel: '繁體',
      hudTitle: 'MCP 助手',
      betaBadge: '4.1.0',
      betaBadgeTitle: '正式發布版 (4.1.0)',
      hudTitleTip: '按住左鍵拖曳 · 點擊標題折疊展開 · 4.1.0',
      minBtnTitle: '最小化 / 展開',
      themeToggleToLight: '切換淺色模式',
      themeToggleToDark: '切換深色模式',
      langCycleTip: '切換語言 (簡/繁/EN/日)',
      hudRowMaster: '外掛狀態',
      hudRowAllow: '自動始終允許',
      hudRowContinue: '自動點擊繼續',
      hudRowBackground: '背景切屏運行',
      hudRowNotif: '桌面通知',
      hudRowStallRecover: '逾時自動續接',
      stateRunning: '運行中',
      statePaused: '已暫停',
      stateOn: '已開啟',
      stateOff: '已關閉',
      stateForeground: '僅前景',
      notifPillEnableTip: '點擊開啟連線逾時桌面通知',
      notifPillDisableTip: '點擊關閉連線逾時桌面通知',
      stallRecoverPillEnableTip: '點擊開啟：連線逾時自動終止並發送「繼續」',
      stallRecoverPillDisableTip: '點擊關閉：連線逾時自動終止並發送「繼續」',
      btnForceRecover: '立即續接',
      btnForceRecoverTip: '立即終止目前對話並自動發送「{prompt}」',
      popupBtnForceRecover: '⚡ 立即終止並發送續接文字',
      toastForceRecoverSent: '⚡ 已觸發立即終止並發送續接指令',
      toastForceRecoverNoTarget: '目前頁面未偵測到可操作的停止按鈕或輸入框',
      hudWaitElapsed: '⏳ 已等待 {elapsed} / 閾值 {limit}分鐘',
      hudWaitConnecting: '⏳ {label} · 已等 {elapsed} / {limit}分鐘',
      hudWaitElapsedNoLimit: '⏳ 等待回應中 · 已等待 {elapsed}',
      hudWaitConnectingNoLimit: '⏳ {label} · 已等 {elapsed}',
      hudStatusForceStopping: '⚡ 手動觸發：正在終止對話並準備發送「{prompt}」...',
      logForceRecoverStop: '⚡ 使用者手動觸發：已終止目前對話，準備自動發送「{prompt}」',
      logForceRecoverDirect: '⚡ 使用者手動觸發：未偵測到停止按鈕，直接自動發送「{prompt}」',
      logForceRecoverSent: '⚡ 手動續接完成：已自動發送「{prompt}」',
      logForceRecoverNoTarget: '⚠️ 未偵測到停止按鈕或輸入框，無法立即終止並發送',
      liveWaiting: '等待 {elapsed}',
      btnEmergency: '緊急停止',
      btnResetBreaker: '解除熔斷',
      btnInspect: '探測按鈕',
      btnDetailedSettings: '詳細設定',
      btnDetailedSettingsTip: '開啟右上角完整設定面板',
      btnLogs: '日誌',
      hudInit: '初始化中...',
      hudCounts: '本頁允許 {allow} · 本次繼續 {task}/{max} · 本頁繼續 {daily}/{cap}',
      hudStatusBreaker: '熔斷: {reason}',
      hudStatusPaused: '已暫停監控',
      hudStatusStallFallback: '⚠️ 連線逾時無進展',
      hudStatusGenerating: 'Gemini 輸出中（等待完成後偵測繼續）',
      hudStatusMonitoring: '監控中',
      hudStatusNonChat: '目前非對話頁面（待機保護中）',
      hudStatusClickedAllow: '已自動點擊「{label}」',
      hudStatusClickedContinue: '已點擊繼續 ({task}/{max})',
      hudStatusRetryClick: '背景重試點擊「{label}」({attempt}/{max})',
      hudStatusSkippedCompletion: '偵測到完工訊號「{cue}」，已跳過繼續',
      hudStatusStallMinutes: '⚠️ 連線/等待已超過 {mins} 分鐘無進展',
      hudStatusStallStopping: '🔄 連線逾時 {mins} 分鐘，正在終止對話...',
      hudStatusStallTyping: '✍️ 正在擬人輸入「{prompt}」...',
      hudStatusStallPacing: '⏳ 擬人防降速停頓中，即將發送「{prompt}」...',
      hudStatusStallSending: '🔄 正在自動發送「{prompt}」恢復對話...',
      hudStatusStallRecovered: '🔄 已自動終止並發送「{prompt}」 ({count}/{max})',
      breakerReasonEmergency: '使用者手動緊急停止',
      breakerReasonTaskLimit: '已達單次任務繼續上限 ({task}/{max})',
      breakerReasonDailyLimit: '已達今日繼續總上限 ({daily}/{cap})',
      breakerReasonQuotaError: '偵測到額度/報錯提示（「{kw}」）',
      breakerReasonStagnant: '連續輸出無新進展，疑似死循環',
      logsEmpty: '暫無操作紀錄',
      logsClearBtn: '清空',
      inspectRefreshBtn: '重新整理',
      inspectFound: '發現 {count} 個可見按鈕（點擊新增至規則）：',
      inspectNone: '目前頁面未發現可點擊按鈕',
      inspectAddAllow: '+允許詞',
      inspectAddedAllow: '已加允許 ✓',
      inspectAddCont: '+繼續詞',
      inspectAddedCont: '已加繼續 ✓',
      logReady: '🚀 Gemini MCP Auto Helper 4.1.0 已就緒',
      logClickedAllow: '✅ 自動點擊[{tag}]：「{label}」',
      logRetriedAllow: '🔁 背景重試點擊允許：「{label}」 ({attempt}/{max})',
      logClickedContinue: '▶️ 自動點擊繼續：「{label}」 ({task}/{max})',
      logRetriedContinue: '🔁 背景重試點擊繼續：「{label}」 ({attempt}/{max})',
      logSkippedCompletion: '🛡️ 偵測到完工訊號「{cue}」，跳過點擊「{label}」',
      logBreakerTripped: '🛑 熔斷觸發: {reason}',
      logBreakerCleared: '✅ 已解除熔斷並重設本次任務計數',
      logPromptReset: '💬 偵測到使用者發送新指令，本次繼續計數已歸零',
      logPromptClearBreaker: '偵測到新訊息，自動重設單次任務繼續計數',
      logChatChangedClearBreaker: '已切換對話，自動重設熔斷狀態',
      logDailyReset: '新的一天已自動重設每日額度計數',
      logLimitClearDaily: '今日計數已清零或上限已放寬，自動解除每日熔斷',
      logLimitClearTask: '單次任務上限已提高，自動解除任務熔斷',
      logStallTriggered: '🔔 偵測到連線/等待連續超過 {mins} 分鐘無新進展，已發送桌面通知',
      logStallRecovered: '✅ 連線/生成已恢復正常，已清除逾時提醒',
      logStallProgress: '✅ 偵測到新輸出進展，已清除連線逾時提醒',
      logStallRecoverStop: '🔄 連線/等待已逾時 {mins} 分鐘，自動終止目前對話並準備發送「{prompt}」',
      logStallRecoverConfirmCancel: '🛑 偵測到取消產生確認彈窗，自動點擊「{label}」',
      logStallRecoverDirect: '🔄 連線/等待已逾時 {mins} 分鐘，未偵測到停止按鈕，直接自動發送「{prompt}」',
      logStallRecoverSent: '🔄 逾時自動恢復完成：已發送「{prompt}」 ({count}/{max})',
      logStallRecoverDraftSkip: '⚠️ 輸入框已有未發送內容，已跳過逾時自動發送「{prompt}」',
      logStallRecoverFailed: '⚠️ 逾時自動恢復未能完成（未找到輸入框或停止未生效），請手動檢查',
      logStallRecoverLimit: '⚠️ 已達單次任務逾時自動恢復上限 ({count}/{max})，停止自動重試',
      logStallRecoverOn: '🔄 連線逾時自動終止並繼續已開啟',
      logStallRecoverOff: '🔄 連線逾時自動終止並繼續已關閉',
      logAddedAllowKw: '➕ 已新增自訂允許詞：「{text}」',
      logAddedContKw: '➕ 已新增自訂繼續詞：「{text}」',
      tagAlwaysAllow: '始終允許',
      tagSingleAllow: '允許',
      popupTitle: 'Gemini MCP 助手',
      popupSubtitle: '背景自動允許 · 無推薦自動續接 · 預設模型鎖定',
      popupBetaNotice: '✅ 正式發布版 (4.1.0)',
      popupMasterTitle: '總開關',
      popupThemeLight: '☀️ 淺色模式',
      popupThemeDark: '🌙 深色模式',
      popupStatAllow: '今日允許',
      popupStatContinue: '今日繼續',
      popupStatLive: '目前狀態',
      livePending: '待偵測',
      liveNeedsReload: '請重新整理 Gemini',
      liveNoTab: '未開啟 Gemini',
      liveTripped: '已熔斷',
      livePaused: '已暫停',
      liveStall: '連線逾時',
      liveStandby: '非對話待機',
      liveBgReady: '背景就緒',
      liveMonitoring: '監控中',
      secCore: '核心自動化',
      lblAutoAllow: '自動點擊 MCP「始終允許」',
      lblPreferAlways: '優先選擇「始終允許」（推薦）',
      lblFallbackSingle: '無始終允許時回退點「允許一次」',
      lblAutoContinue: '自動點擊下方「繼續」按鈕',
      lblBgMode: '背景靜默運行（切屏 / 最小化不中斷）',
      lblPreventDiscard: '防止 Chrome 休眠丟棄 Gemini 分頁',
      lblShowHud: '在 Gemini 頁面顯示懸浮窗',
      secBreaker: '防刷額度熔斷保護',
      lblMaxTask: '單次任務繼續上限',
      lblDailyCap: '每日繼續總上限 (0=無上限)',
      lblCooldown: '繼續冷卻 (秒)',
      lblSettle: '輸出停穩等待 (秒)',
      lblStopCompletion: '偵測到「全部完成」等完工訊號時跳過繼續',
      lblStopStagnant: '輸出無新進展 / 重複時自動熔斷',
      lblStopQuota: '偵測到限流 / 額度 / 報錯提示時立刻熔斷',
      lblHumanPacing: '擬人防降速節流（隨機延遲 + 逐字輸入，降低限流風險）',
      secNotif: '桌面通知提醒 (連線逾時 / 卡死)',
      btnNotifOn: '桌面通知：開啟',
      btnNotifOff: '桌面通知：關閉',
      lblStallEnable: '連線 / 卡死逾時發送電腦桌面通知',
      lblStallMinutes: '連線逾時提醒閾值 (分鐘)',
      lblStallRecoverEnable: '逾時卡住時自動終止對話並發送續接文字',
      lblStallRecoverMinutes: '自動終止續接閾值 (分鐘)',
      lblStallRecoverMax: '單次任務最多自動恢復次數',
      lblStallRecoverPrompt: '自訂續接發送文字',
      phStallRecoverPrompt: '預設：继续，刚才mcp连接断开了',
      btnTestNotif: '測試通知',
      secCustom: '自訂匹配詞（可選，換行或逗號分隔）',
      lblCustomAllow: '額外「始終允許」關鍵詞',
      phCustomAllow: '例如：始終同意、允許此工具',
      lblCustomCont: '額外「繼續」關鍵詞',
      phCustomCont: '例如：繼續下一步、接著寫',
      btnResetStats: '清零計數',
      btnResetHudPos: '復位懸浮窗',
      btnDefaults: '恢復預設',
      btnSave: '儲存設定',
      toastSaved: '設定已儲存並同步至 Gemini 頁面',
      toastSavedBtn: '已儲存設定',
      toastEnabledOn: '已開啟自動助手',
      toastEnabledOff: '已暫停自動助手',
      toastSynced: '開關已即時同步至 Gemini 頁面',
      toastNotifOn: '已開啟桌面通知提醒',
      toastNotifOff: '已關閉桌面通知提醒',
      toastThemeLight: '已切換為淺色（白晝）模式',
      toastThemeDark: '已切換為深色（夜間）模式',
      toastLangChanged: '介面語言已切換',
      toastHudPosReset: '已將懸浮窗重設回右下角預設位置',
      toastTestNotifUnsupported: '目前環境不支援發送桌面通知',
      toastTestNotifFailed: '通知發送失敗，請檢查系統與 Chrome 通知權限',
      toastTestNotifSent: '已發送測試桌面通知，請查看螢幕右下角',
      toastDefaultsRestored: '已恢復預設安全設定',
      toastEmergencySent: '已向 Gemini 分頁發送緊急停止指令',
      toastNeedsReload: '偵測到 Gemini 頁面，請先按 F5 重新整理後重試',
      toastNoGeminiTab: '目前未偵測到已開啟的 Gemini 分頁',
      toastBreakerReset: '已解除熔斷並重設本次任務計數',
      toastStatsReset: '今日統計計數已清零',
      bgNotifStallTitle: 'Gemini 連線已超過 {mins} 分鐘',
      bgNotifStallMsg: '偵測到該對話連續連線/等待超過 {mins} 分鐘仍無新進展，點擊此處立即切回對應分頁檢查。',
      bgNotifTestTitle: 'KenEasy Gemini MCP 助手 · 桌面通知正常',
      bgNotifTestMsg: '當 Gemini 連線或等待逾時無進展時，系統將彈出此類提醒，點擊即可切回對應分頁。',
      bgNotifBreakerTitle: 'Gemini 自動助手已觸發安全熔斷',
      bgNotifBreakerMsg: '{reason}。點擊此處切回對應 Gemini 分頁查看。',
      scopeChat: '本對話',
      scopeGlobal: '全域預設',
      scopeChatCustom: '本對話獨立設定',
      scopeFollowGlobal: '跟隨全域',
      scopeResetBtn: '恢復全域',
      scopeResetTip: '清除本對話獨立開關並恢復跟隨全域設定',
      scopeChatTip: '目前僅修改此對話的獨立開關（不影響其他對話）',
      scopeGlobalTip: '目前修改全域預設開關（對未單獨設定的對話生效）',
      chatLabelNew: '新對話',
      chatLabelId: '對話 #{id}',
      chatLabelGem: 'Gem · {id}',
      secCurrentChat: '目前對話獨立控制',
      secGlobalSettings: '全域預設設定',
      chatEmergencyBtn: '僅停本對話',
      chatResumeBtn: '解除本對話',
      btnEmergencyAll: '停止全部對話',
      toastChatUpdated: '已更新目前對話的獨立設定',
      toastChatReset: '目前對話已恢復跟隨全域預設',
      toastEmergencyChatSent: '已單獨緊急停止目前對話（其他對話不受影響）',
      toastEmergencyAllSent: '已向全部 Gemini 分頁發送緊急停止指令',
      logChatOverrideSet: '🎛️ 本對話獨立設定：{key} -> {val}',
      logChatOverrideCleared: '↩️ 本對話已恢復跟隨全域預設設定',
      logChatEmergencyRestored: '🛑 已恢復此對話的獨立緊急停止狀態',
      logMainWorldRetry: '⚡ 背景主世界點擊升級：「{label}」 ({attempt}/{max})',
      chatNoActiveTab: '未偵測到活動對話頁',
      chatOverrideTag: '獨立',
      chatEmergencyHint: '僅停止目前對話，不影響其他分頁或對話',
      lblChatEnabled: '本對話總開關',
      lblChatAllow: '自動始終允許',
      lblChatContinue: '自動點擊繼續',
      lblChatBackground: '背景 / 最小化運行',
      lblChatNotif: '桌面逾時通知',
      lblChatRecover: '逾時自動續接',
      lblChatModelLock: '鎖定預設模型',
      hudRowModelLock: '預設模型',
      modelUnset: '未設定',
      modelUnknown: '未偵測到',
      modelPickTip: '點擊設定或探測預設模型',
      modelLockPillEnableTip: '點擊開啟：偵測到模型偏離時自動切回預設模型',
      modelLockPillDisableTip: '點擊關閉預設模型鎖定',
      modelPanelCurrent: '目前模型：{current}',
      modelPanelTarget: '預設模型',
      modelPanelPlaceholder: '輸入模型名稱（如 Pro / Thinking / 2.5 Pro）',
      modelPanelSaveBtn: '儲存',
      modelPanelUseCurrentBtn: '設為目前',
      modelPanelDetectBtn: '探測列表',
      modelPanelSwitchNowBtn: '立即切回',
      modelPanelPresetsLabel: '快速選擇：',
      modelPanelDetectedLabel: '頁面探測到：',
      modelPanelMismatch: '⚠️ 目前模型與預設不一致',
      modelPanelMatched: '✓ 已符合預設模型',
      hudStatusModelSwitching: '🔄 正在切換至預設模型「{model}」({attempt}/{max})...',
      hudStatusModelSwitched: '✅ 已切換至預設模型「{model}」',
      hudStatusModelChecking: '🔍 正在校驗預設模型「{model}」...',
      hudStatusModelDeferredNarrow: '📐 視窗較窄，已暫緩模型校驗（自動允許/繼續正常）',
      hudStatusModelManualNarrowHidden: '📐 目前視窗過窄導致模型按鈕已隱藏，請拉寬視窗後重試',
      breakerReasonModelNotFound: '模型列表中未找到預設模型「{model}」',
      breakerReasonModelDisabled: '預設模型「{model}」目前不可用/已達上限',
      breakerReasonModelNoSwitcher: '未找到可用的模型切換入口（目標：「{model}」）',
      breakerReasonModelReverted: '預設模型「{model}」反覆被切回或無法保持使用',
      breakerReasonModelSwitchFailed: '多次嘗試後仍無法切換至預設模型「{model}」',
      logModelMismatch: '⚠️ 偵測到目前模型「{current}」≠ 預設模型「{model}」，準備自動切回',
      logModelSwitchOpen: '🔄 正在開啟模型選單嘗試切換至「{model}」({attempt}/{max})',
      logModelSwitched: '✅ 已成功切換至預設模型：「{model}」',
      logModelVerified: '✅ 已校驗目前模型為預設模型：「{model}」',
      logModelDisabled: '❌ 目標模型「{model}」不可用/已鎖定：{reason}',
      logModelNotFound: '⚠️ 模型選單中未找到「{model}」',
      logModelNoSwitcher: '⚠️ 頁面未偵測到可用的模型切換按鈕（目標：「{model}」）',
      logModelDeferredNarrow: '📐 視窗較窄或正在縮放，模型切換按鈕暫不可見，已暫緩模型校驗（自動允許/繼續正常可用）',
      logModelManualNarrowHidden: '📐 目前視窗過窄導致模型按鈕已隱藏，請拉寬視窗後重試（目標：「{model}」）',
      logModelReverted: '⚠️ 模型被切回為「{current}」（期望「{model}」，已嘗試 {attempt}/{max}）',
      logModelUnavailableWarn: '⚠️ 預設模型「{model}」暫不可用（{reason}），已延後重試',
      logModelLockOn: '🔒 預設模型鎖定已開啟',
      logModelLockOff: '🔓 預設模型鎖定已關閉',
      logPreferredModelSet: '🎯 已設定預設模型為：「{model}」',
      logModelAutoRecorded: '🎯 偵測到你選擇了「{model}」，已自動記為預設模型（偏離將自動切回）',
      secModelLock: '預設模型鎖定與自動切換',
      lblModelLockEnable: '啟用預設模型鎖定（偏離自動切回，不可用時報錯停止）',
      lblPreferredModel: '預設工作模型（點選上方預設，或手動輸入）',
      phPreferredModel: '例如：Auto、4 Hydrogen、4 Neon、4 Carbon',
      lblThinkingLevel: '思考等級（Thinking Level）',
      phThinkingLevel: '例如：Low、Medium、High、XHigh',
      thinkingLevelAuto: '不限',
      thinkingLevelUnsupportedHint: '目前模型由系統自動決定思考深度，無需手動設定',
      toastThinkingLevelSet: '已設定思考等級為：{level}',
      toastThinkingLevelAuto: '已將思考等級設為不限（跟隨預設）',
      toastThinkingLevelClamped: '「{model}」不支援更高思考等級，已自動調整為 {level}',
      logThinkingLevelSet: '🧠 已記錄思考等級為：「{level}」',
      hudStatusThinkingSwitching: '🧠 正在切換思考等級為「{level}」...',
      hudRowThinkingLevel: '思考等級',
      lblDefaultKeywordsTitle: '內建預設關鍵詞管理（可逐個關閉/恢復或刪除）',
      lblDefaultKeywordsHint: '清楚列出目前生效的內建與自訂關鍵詞；點擊即可停用/啟用，點 × 可刪除',
      btnRestoreDefaultKeywords: '還原全部預設詞',
      secKeywordManager: '偵測關鍵詞視覺化管理',
      kwGroupContinue: '繼續詞',
      kwGroupContinueDesc: '辨識右下角推薦按鈕/快捷回覆；點詞條可關閉/啟用，點 × 可刪除預設詞',
      kwGroupAllow: '始終允許',
      kwGroupAllowDesc: '辨識 MCP 工具授權視窗中的「始終允許」按鈕',
      kwGroupCompletion: '完工停止',
      kwGroupCompletionDesc: '回覆出現以下詞且無截斷訊號時，暫停自動繼續',
      kwGroupTruncation: '截斷續接',
      kwGroupTruncationDesc: '出現工具上限或截斷提示時，優先觸發自動續接',
      kwGroupQuota: '限流熔斷',
      kwGroupQuotaDesc: '偵測到限流或額度耗盡提示時，立即安全停止',
      phCustomCompletion: '例如：全部任務已結束、無需繼續',
      phCustomTruncation: '例如：輸出被截斷、請回覆繼續',
      phCustomQuota: '例如：額度已用完、今日上限',
      kwSearchPlaceholder: '搜尋/篩選目前分組關鍵詞...',
      kwAddPlaceholder: '輸入新關鍵詞（Enter 新增）',
      kwAddBtn: '+ 新增',
      kwRestoreGroupBtn: '還原本組預設詞',
      kwCountSummary: '生效 {active} · 已關 {disabled} · 已刪 {deleted} · 自訂 {custom}',
      kwChipDisableTip: '點擊暫時關閉此預設詞（保留可見，隨時恢復）',
      kwChipEnableTip: '已關閉：點擊重新啟用此預設詞',
      kwChipDeleteTip: '刪除此關鍵詞（預設詞可一鍵還原）',
      kwChipCustomTag: '自訂',
      kwEmptyList: '目前篩選下無符合的關鍵詞',
      toastKeywordAdded: '已新增關鍵詞：「{kw}」',
      toastKeywordDisabled: '已關閉預設詞：「{kw}」',
      toastKeywordEnabled: '已重新啟用預設詞：「{kw}」',
      toastKeywordDeleted: '已刪除關鍵詞：「{kw}」',
      toastKeywordsRestored: '已還原本組全部內建預設關鍵詞',
      toastKeywordDuplicate: '關鍵詞「{kw}」已存在',
      lblCurrentDetectedModel: '頁面目前模型',
      lblModelMaxRetries: '切回失敗重試上限',
      lblStopOnModelUnavailable: '目標模型不可用或反覆被切回時立即報錯停止',
      btnUseCurrentModel: '使用目前模型',
      btnDetectModels: '探測模型',
      btnSwitchModelNow: '🔄 立即切回',
      toastModelSetCurrent: '已將預設模型設為目前模型：「{model}」',
      toastModelNotDetected: '未能在目前頁面偵測到模型名稱，請先開啟 Gemini 對話頁',
      toastModelDetectedCount: '已從頁面探測到 {count} 個可選模型',
      toastModelSwitchTriggered: '已觸發偵測並切換至預設模型：「{model}」',
      toastModelNoTarget: '請先設定預設模型名稱',
      toastModelNarrowHidden: '目前視窗過窄導致模型按鈕已隱藏，請拉寬視窗後重試',
      bgNotifModelErrorTitle: 'Gemini 預設模型不可用，已報錯停止',
      bgNotifModelErrorMsg: '{reason}。點擊此處切回對應 Gemini 分頁處理。',
      liveModelError: '模型異常停止',
      secAdvanced: '進階與安全設定',
      lblAutoTypeContinueNoChip: 'AI 忘記彈出右下角推薦對話時自動輸入「繼續」',
      lblMissingChipDelay: '無推薦對話等待 (秒)',
      lblMissingChipPrompt: '無推薦對話時自動發送文字',
      phMissingChipPrompt: '預設：继续',
      hudStatusMissingChipWaiting: '⏳ 未見右下角推薦按鈕，{sec}秒後自動發送「{prompt}」...',
      hudStatusMissingChipSent: '✍️ 無推薦按鈕，已自動發送「{prompt}」({task}/{max})',
      logMissingChipSent: '✍️ 右下角未彈出推薦對話，已自動發送「{prompt}」 ({task}/{max})',
      logMissingChipDraftSkip: '⚠️ 輸入框已有未發送內容，已跳過自動補發「{prompt}」',
      modelPresetHint: '直接點選預設模型（無需自動抓取，徹底避免亂碼）',
      toastOpenPopupFallback: '已開啟詳細設定視窗',
      hudRowErrorBranch: '報錯新分支',
      errorBranchPillEnableTip: '開啟後：連續報錯重試超過設定次數（預設10次）自動從此展開新分支繼續',
      errorBranchPillDisableTip: '關閉超次自動展開新分支（超次後將熔斷停止）',
      lblAutoErrorRecover: '自動偵測異常報錯並點擊重試/載入鍵繼續',
      lblAutoBranchOnError: '連續報錯重試超過閾值時自動從此展開新分支繼續',
      lblErrorBranchThreshold: '觸發新分支連續報錯閾值 (次)',
      lblMaxErrorBranches: '單次任務最多自動分支次數',
      lblChatErrorBranch: '超次報錯新分支',
      hudStatusErrorRetrying: '🛠️ 偵測到異常報錯，正在自動重試 ({count}/{max})...',
      hudStatusErrorBranching: '🌿 連續報錯超過 {max} 次，正在自動展開新分支繼續...',
      hudStatusErrorBranched: '🌿 已展開新分支繼續 ({branch}/{maxBranch})',
      logErrorDetectedRetry: '🛠️ 偵測到異常報錯（「{detail}」），自動點擊重試/載入鍵 ({count}/{max})',
      logErrorDetectedContinue: '🛠️ 偵測到異常報錯（「{detail}」），自動解除並補發繼續 ({count}/{max})',
      logErrorRecovered: '✅ 異常報錯已恢復正常，報錯重試計數已歸零',
      logErrorBranchStart: '🌿 連續報錯重試已超過 {max} 次，開始自動展開新分支繼續...',
      logErrorBranchSuccess: '🌿 已透過「{method}」成功展開新分支繼續 ({branch}/{maxBranch})',
      logErrorBranchFailed: '⚠️ 未能自動展開新分支，已安全停止並提醒',
      breakerReasonRepeatedError: '連續報錯重試超過 {max} 次仍失敗，已安全熔斷停止',
      hudToastContinueTitle: '▶️ 已自動點擊繼續 ({task}/{max})',
      hudToastContinueDetail: '已點擊「{label}」，正在等待 Gemini 繼續輸出',
      hudToastMissingChipTitle: '✍️ 已自動發送「{prompt}」({task}/{max})',
      hudToastMissingChipDetail: '未見推薦按鈕，已自動輸入並發送續接指令',
      hudToastAllowTitle: '✅ 已自動允許 MCP 權限',
      hudToastAllowDetail: '已自動點擊「{label}」',
      hudToastModelLockOnTitle: '🔒 已開啟「預設模型鎖定」',
      hudToastModelLockOnDetail: '目前鎖定「{model}」，若 Gemini 自動切換其他模型將自動切回',
      hudToastModelLockOnUnsetDetail: '暫未指定模型；點擊下方預設或在 Gemini 選單選擇後自動鎖定',
      hudToastModelLockOffTitle: '🔓 已關閉「預設模型鎖定」',
      hudToastModelLockOffDetail: '暫停自動校驗模型，不再自動切回',
      hudToastModelSetTitle: '🎯 預設模型已設為「{model}」',
      hudToastModelSetDetail: '模型鎖定已生效，後續偏離時自動切回',
      hudToastModelAutoRecordedTitle: '🎯 已自動記住預設模型「{model}」',
      hudToastModelAutoRecordedDetail: '若 Gemini 後續自動切走將自動切回，可在懸浮窗隨時修改',
      hudToastModelSwitchedTitle: '✅ 已自動切回預設模型「{model}」',
      hudToastModelSwitchedDetail: '模型已對齊，自動助手繼續正常運行',
      hudToastModelNarrowTitle: '📐 視窗較窄，已暫緩模型校驗',
      hudToastModelNarrowDetail: '自動允許與自動繼續不受影響，拉寬視窗後自動恢復',
      hudToastErrorBranchOnTitle: '🌿 已開啟「報錯新分支」',
      hudToastErrorBranchOnDetail: '連續報錯重試超過 {max} 次後，將自動從此展開新分支繼續',
      hudToastErrorBranchOffTitle: '🌿 已關閉「報錯新分支」',
      hudToastErrorBranchOffDetail: '連續報錯超過 {max} 次後將安全停止，不再自動新建分支',
      hudToastErrorRetryTitle: '🛠️ 偵測到報錯，已自動重試 ({count}/{max})',
      hudToastErrorRetryDetail: '正在重新載入並嘗試恢復目前回答',
      hudToastErrorBranchCreatedTitle: '🌿 已自動展開新分支繼續 ({branch}/{maxBranch})',
      hudToastErrorBranchCreatedDetail: '連續報錯超限，已透過「{method}」開啟新分支',
      hudToastStallRecoverTitle: '🔄 連線卡頓已自動續接',
      hudToastStallRecoverDetail: '已自動發送「{prompt}」恢復任務',
      hudToastBreakerTitle: '🛑 已觸發安全停止',
      hudToastBreakerDetail: '{reason}',
      hudToastToggleOnTitle: '✅ 已開啟「{feature}」',
      hudToastToggleOffTitle: '⏸️ 已關閉「{feature}」',
      hudModelStateLockedMatch: '✓ 已鎖定「{target}」· 頁面目前：{current}',
      hudModelStateLockedMismatch: '⚠️ 鎖定「{target}」≠ 頁面目前「{current}」',
      hudModelStateNarrow: '📐 窄窗暫緩校驗（目標：{target}）',
      hudModelStateUnset: '未指定預設模型（點選預設或在 Gemini 中選擇）',
      hudRowSilentAudio: '靜音防休眠',
      lblSilentAudioKeepalive: '靜音保活音軌（防 Chrome 後台 5 分鐘休眠/凍結，完全無聲）',
      silentAudioPillEnableTip: '開啟後播放無聲 Web Audio 音軌，阻止 Chrome 後台凍結本分頁',
      silentAudioPillDisableTip: '點擊關閉靜音防休眠（分頁 🔊 圖示會隨即消失）',
      silentAudioWhyBtn: '? 為何有音訊',
      silentAudioWhyBtnShort: '?',
      silentAudioWhyTip: '為什麼瀏覽器分頁會出現 🔊 圖示？（點此查看）',
      silentAudioWhyTitle: '🔊 為什麼分頁會顯示 🔊 圖示？',
      silentAudioWhyLead: '這是 Chrome 後台防休眠保活機制，全程完全無聲。',
      silentAudioWhyBody1: 'Chrome 會自動凍結切到後台超過 5 分鐘的一般網頁，導致 Gemini 暫停。正在播放音訊的分頁不會被凍結。',
      silentAudioWhyBody2: '開啟後外掛會透過 Web Audio 播放人耳聽不到的極低電平無聲音軌，不影響聽歌看影片；關閉開關或離開頁面即停止，🔊 圖示隨即消失。',
      silentAudioStateActive: '🔊 無聲保活',
      silentAudioStateWaiting: '⏳ 點頁啟動',
      silentAudioStateOff: '已關閉',
      silentAudioStateUnsupported: '不支援',
      silentAudioToggleOnBtn: '🔊 開啟靜音防休眠',
      silentAudioToggleOffBtn: '🔇 關閉靜音防休眠',
      silentAudioGotItBtn: '知道了',
      hudToastSilentAudioOnTitle: '🔊 已開啟「靜音防休眠」',
      hudToastSilentAudioOnDetail: '已啟動無聲保活音軌，切頁或後台時此對話不會被 Chrome 凍結',
      hudToastSilentAudioWaitingDetail: '已開啟，點擊頁面任意處即可啟動無聲保活音軌',
      hudToastSilentAudioOffTitle: '🔇 已關閉「靜音防休眠」',
      hudToastSilentAudioOffDetail: '無聲保活音軌已停止，分頁 🔊 圖示會隨即消失',
      logSilentAudioOn: '🔊 靜音保活音軌已啟動（防 Chrome 後台凍結）',
      logSilentAudioWaiting: '⏳ 靜音保活已開啟，點擊頁面任意處後自動啟動',
      logSilentAudioOff: '🔇 靜音保活音軌已停止',
      guideBtnTitle: '開啟極簡上手教學',
      guideBtnLabel: '📖 教學',
      guideHeaderTitle: '✨ 10 秒上手',
      guideStepIndicator: '第 {step} / {total} 步',
      guideSkipBtn: '跳過 Skip',
      guideNextBtn: '下一步 →',
      guideDoneBtn: '開始使用 ✓',
      guideStep1Title: '1. 自動允許 & 自動繼續',
      guideStep1Body: 'MCP 授權彈窗和「繼續」按鈕會自動點，不用盯著螢幕。',
      guideStep2Title: '2. 區分「本對話」與「全域預設」',
      guideStep2Body: '點頂部「本對話」只改目前視窗，切到「全域預設」才改全部對話。',
      guideStep3Title: '3. 🔊 靜音防休眠（推薦）',
      guideStep3Body: '切頁 5 分鐘怕被 Chrome 凍結？開啟下方無聲保活，後台也能一直跑。',
      guideStep4Title: '4. 隨時暫停或微調',
      guideStep4Body: '點「外掛狀態」可一鍵暫停，點「⚙ 詳細設定」調整更多選項。',
      guideSkipAudioBannerTitle: '💡 切頁怕停住？推薦開啟「🔊 靜音防休眠」',
      guideSkipAudioBannerBody: '開啟後播放完全無聲的保活音軌，防止 Chrome 後台 5 分鐘凍結本對話。',
      guideSkipAudioEnableBtn: '🔊 開啟靜音防休眠',
      guideSkipAudioAlreadyOnBtn: '✓ 已開啟，知道了',
      guideSkipAudioDismissBtn: '暫不開啟',
      githubBtnLabel: 'GitHub',
      githubBtnShort: 'GH',
      githubBtnTitle: '開啟 GitHub 專案主頁',
      breakerReasonAntiBot: '偵測到 Google 異常流量 / 人機驗證，已立即停機保護，請稍後手動驗證再繼續',
      hudStatusHumanPacingWait: '🛡️ 擬人防風控等待中 ({secs}s)...',
      logAntiBotTripped: '🛡️ 偵測到異常流量 / 人機驗證（「{kw}」），已立即停止自動化'
    },
    en: {
      langLabel: 'EN',
      hudTitle: 'MCP Helper',
      betaBadge: '4.1.0',
      betaBadgeTitle: 'Stable Release (4.1.0)',
      hudTitleTip: 'Hold & drag to move · Click title to collapse · 4.1.0',
      minBtnTitle: 'Minimize / Expand',
      themeToggleToLight: 'Switch to Light Mode',
      themeToggleToDark: 'Switch to Dark Mode',
      langCycleTip: 'Switch Language (简/繁/EN/日)',
      hudRowMaster: 'Extension',
      hudRowAllow: 'Auto Always Allow',
      hudRowContinue: 'Auto Continue',
      hudRowBackground: 'Background Run',
      hudRowNotif: 'Desktop Alert',
      hudRowStallRecover: 'Stall Auto-Resume',
      stateRunning: 'Active',
      statePaused: 'Paused',
      stateOn: 'On',
      stateOff: 'Off',
      stateForeground: 'FG Only',
      notifPillEnableTip: 'Enable stall timeout desktop notification',
      notifPillDisableTip: 'Disable stall timeout desktop notification',
      stallRecoverPillEnableTip: 'Enable auto-stop & send continue on stall timeout',
      stallRecoverPillDisableTip: 'Disable auto-stop & send continue on stall timeout',
      btnForceRecover: 'Resume Now',
      btnForceRecoverTip: 'Immediately stop current turn and send "{prompt}"',
      popupBtnForceRecover: '⚡ Stop & Send Continue Now',
      toastForceRecoverSent: '⚡ Triggered immediate stop & resume',
      toastForceRecoverNoTarget: 'No stop button or prompt input found on page',
      hudWaitElapsed: '⏳ Waiting {elapsed} / {limit}m limit',
      hudWaitConnecting: '⏳ {label} · {elapsed} / {limit}m',
      hudWaitElapsedNoLimit: '⏳ Waiting · {elapsed}',
      hudWaitConnectingNoLimit: '⏳ {label} · {elapsed}',
      hudStatusForceStopping: '⚡ Manual trigger: stopping turn to send "{prompt}"...',
      logForceRecoverStop: '⚡ Manual trigger: stopped current turn, preparing to send "{prompt}"',
      logForceRecoverDirect: '⚡ Manual trigger: no stop button found, sending "{prompt}" directly',
      logForceRecoverSent: '⚡ Manual resume complete: sent "{prompt}"',
      logForceRecoverNoTarget: '⚠️ No stop button or input box found; cannot force resume',
      liveWaiting: 'Wait {elapsed}',
      btnEmergency: 'E-Stop',
      btnResetBreaker: 'Reset Trip',
      btnInspect: 'Inspect',
      btnDetailedSettings: 'Settings',
      btnDetailedSettingsTip: 'Open full settings popup in top-right toolbar',
      btnLogs: 'Logs',
      hudInit: 'Initializing...',
      hudCounts: 'Page Allow {allow} · Task {task}/{max} · Page Cont {daily}/{cap}',
      hudStatusBreaker: 'Tripped: {reason}',
      hudStatusPaused: 'Monitoring paused',
      hudStatusStallFallback: '⚠️ Connection stalled',
      hudStatusGenerating: 'Gemini streaming (waiting to settle)',
      hudStatusMonitoring: 'Monitoring',
      hudStatusNonChat: 'Non-chat page (idle guard active)',
      hudStatusClickedAllow: 'Auto-clicked "{label}"',
      hudStatusClickedContinue: 'Clicked Continue ({task}/{max})',
      hudStatusRetryClick: 'Retrying "{label}" ({attempt}/{max})',
      hudStatusSkippedCompletion: 'Completion cue "{cue}" detected, skipped',
      hudStatusStallMinutes: '⚠️ Stalled for {mins}+ min with no progress',
      hudStatusStallStopping: '🔄 Stalled {mins}m, stopping turn...',
      hudStatusStallTyping: '✍️ Naturally typing "{prompt}"...',
      hudStatusStallPacing: '⏳ Natural pause before sending "{prompt}"...',
      hudStatusStallSending: '🔄 Sending "{prompt}" to resume...',
      hudStatusStallRecovered: '🔄 Auto-stopped & sent "{prompt}" ({count}/{max})',
      breakerReasonEmergency: 'Manual emergency stop',
      breakerReasonTaskLimit: 'Per-task continue limit reached ({task}/{max})',
      breakerReasonDailyLimit: 'Daily continue cap reached ({daily}/{cap})',
      breakerReasonQuotaError: 'Quota/error detected ("{kw}")',
      breakerReasonStagnant: 'No new output progress (loop guard)',
      logsEmpty: 'No actions logged yet',
      logsClearBtn: 'Clear',
      inspectRefreshBtn: 'Refresh',
      inspectFound: 'Found {count} visible buttons (click to add rule):',
      inspectNone: 'No clickable buttons detected',
      inspectAddAllow: '+Allow',
      inspectAddedAllow: 'Added ✓',
      inspectAddCont: '+Continue',
      inspectAddedCont: 'Added ✓',
      logReady: '🚀 Gemini MCP Auto Helper 4.1.0 ready',
      logClickedAllow: '✅ Auto-clicked [{tag}]: "{label}"',
      logRetriedAllow: '🔁 Background retry Allow: "{label}" ({attempt}/{max})',
      logClickedContinue: '▶️ Auto-clicked Continue: "{label}" ({task}/{max})',
      logRetriedContinue: '🔁 Background retry Continue: "{label}" ({attempt}/{max})',
      logSkippedCompletion: '🛡️ Completion cue "{cue}" detected, skipped "{label}"',
      logBreakerTripped: '🛑 Circuit breaker tripped: {reason}',
      logBreakerCleared: '✅ Circuit breaker cleared and task counter reset',
      logPromptReset: '💬 New user prompt detected, task continue counter reset',
      logPromptClearBreaker: 'New user message detected, auto-reset task continue counter',
      logChatChangedClearBreaker: 'Switched conversation, auto-reset circuit breaker',
      logDailyReset: 'New calendar day, daily counter auto-reset',
      logLimitClearDaily: 'Daily count cleared or cap raised, daily breaker auto-cleared',
      logLimitClearTask: 'Per-task limit raised, task breaker auto-cleared',
      logStallTriggered: '🔔 Stalled for {mins}+ min with no progress, desktop alert sent',
      logStallRecovered: '✅ Connection/generation recovered, stall alert cleared',
      logStallProgress: '✅ New output progress detected, stall alert cleared',
      logStallRecoverStop: '🔄 Stalled for {mins}+ min, auto-stopping turn to send "{prompt}"',
      logStallRecoverConfirmCancel: '🛑 Detected cancel-generation dialog, auto-clicking "{label}"',
      logStallRecoverDirect: '🔄 Stalled for {mins}+ min (no stop button), sending "{prompt}" directly',
      logStallRecoverSent: '🔄 Stall auto-recovery sent "{prompt}" ({count}/{max})',
      logStallRecoverDraftSkip: '⚠️ Unsent draft in input box, skipped auto-sending "{prompt}"',
      logStallRecoverFailed: '⚠️ Stall auto-recovery could not complete (input unavailable or stop failed)',
      logStallRecoverLimit: '⚠️ Reached max stall auto-recoveries ({count}/{max}) for this task',
      logStallRecoverOn: '🔄 Stall auto-stop & resume enabled',
      logStallRecoverOff: '🔄 Stall auto-stop & resume disabled',
      logAddedAllowKw: '➕ Added custom Allow keyword: "{text}"',
      logAddedContKw: '➕ Added custom Continue keyword: "{text}"',
      tagAlwaysAllow: 'Always Allow',
      tagSingleAllow: 'Allow',
      popupTitle: 'Gemini MCP Helper',
      popupSubtitle: 'True BG Run · Missing-Chip Auto-Send · Preset Model Lock',
      popupBetaNotice: '✅ Stable Release (4.1.0)',
      popupMasterTitle: 'Master Switch',
      popupThemeLight: '☀️ Light',
      popupThemeDark: '🌙 Dark',
      popupStatAllow: 'Allowed',
      popupStatContinue: 'Continued',
      popupStatLive: 'Status',
      livePending: 'Checking',
      liveNeedsReload: 'Reload Gemini',
      liveNoTab: 'No Gemini Tab',
      liveTripped: 'Tripped',
      livePaused: 'Paused',
      liveStall: 'Stalled',
      liveStandby: 'Standby',
      liveBgReady: 'BG Ready',
      liveMonitoring: 'Active',
      secCore: 'Core Automation',
      lblAutoAllow: 'Auto-click MCP "Always allow"',
      lblPreferAlways: 'Prefer "Always allow" (Recommended)',
      lblFallbackSingle: 'Fallback to "Allow once" if unavailable',
      lblAutoContinue: 'Auto-click "Continue / Yes" action',
      lblBgMode: 'Run silently in background / minimized',
      lblPreventDiscard: 'Prevent Chrome from discarding Gemini tabs',
      lblShowHud: 'Show floating HUD on Gemini pages',
      secBreaker: '6-Layer Quota Circuit Breaker',
      lblMaxTask: 'Max continues per task',
      lblDailyCap: 'Daily continue cap (0=∞)',
      lblCooldown: 'Continue cooldown (s)',
      lblSettle: 'Output settle wait (s)',
      lblStopCompletion: 'Skip continue when completion cue detected',
      lblStopStagnant: 'Trip breaker on stagnant / repeated output',
      lblStopQuota: 'Trip breaker immediately on rate/quota errors',
      lblHumanPacing: 'Human-like pacing (random delays + natural typing to avoid throttling)',
      secNotif: 'Desktop Stall Notifications',
      btnNotifOn: 'Alerts: ON',
      btnNotifOff: 'Alerts: OFF',
      lblStallEnable: 'Send OS notification on connection stall',
      lblStallMinutes: 'Stall alert threshold (mins)',
      lblStallRecoverEnable: 'Auto-stop & send continue prompt when stalled',
      lblStallRecoverMinutes: 'Auto-recover threshold (mins)',
      lblStallRecoverMax: 'Max auto-recoveries / task',
      lblStallRecoverPrompt: 'Custom reconnect prompt text',
      phStallRecoverPrompt: 'Default: 继续，刚才mcp连接断开了',
      btnTestNotif: 'Test Alert',
      secCustom: 'Custom Keywords (comma or newline separated)',
      lblCustomAllow: 'Extra "Always allow" keywords',
      phCustomAllow: 'e.g. Always permit, Allow this tool',
      lblCustomCont: 'Extra "Continue" keywords',
      phCustomCont: 'e.g. Keep going, Proceed next',
      btnResetStats: 'Reset Stats',
      btnResetHudPos: 'Reset HUD',
      btnDefaults: 'Defaults',
      btnSave: 'Save Settings',
      toastSaved: 'Settings saved and synced to Gemini tabs',
      toastSavedBtn: 'Settings saved',
      toastEnabledOn: 'Automation enabled',
      toastEnabledOff: 'Automation paused',
      toastSynced: 'Changes synced live to Gemini tabs',
      toastNotifOn: 'Desktop notifications enabled',
      toastNotifOff: 'Desktop notifications muted',
      toastThemeLight: 'Switched to Light Mode',
      toastThemeDark: 'Switched to Dark Mode',
      toastLangChanged: 'Language updated',
      toastHudPosReset: 'Floating HUD position reset to bottom-right',
      toastTestNotifUnsupported: 'Desktop notifications unavailable here',
      toastTestNotifFailed: 'Notification failed; check OS & Chrome permissions',
      toastTestNotifSent: 'Test notification sent (check bottom-right)',
      toastDefaultsRestored: 'Safe defaults restored',
      toastEmergencySent: 'Emergency stop sent to Gemini tabs',
      toastNeedsReload: 'Gemini tab found; press F5 to reload and retry',
      toastNoGeminiTab: 'No open Gemini tabs detected',
      toastBreakerReset: 'Breaker reset and task counter cleared',
      toastStatsReset: 'Daily statistics cleared',
      bgNotifStallTitle: 'Gemini stalled for {mins}+ min',
      bgNotifStallMsg: 'No new progress for over {mins} minutes. Click here to jump straight to the Gemini tab.',
      bgNotifTestTitle: 'KenEasy Gemini MCP Helper · Alert Ready',
      bgNotifTestMsg: 'You will receive alerts like this when a Gemini tool call or reply stalls. Click to focus tab.',
      bgNotifBreakerTitle: 'Gemini MCP Helper Circuit Breaker Tripped',
      bgNotifBreakerMsg: '{reason}. Click here to jump back to the Gemini tab.',
      scopeChat: 'This chat',
      scopeGlobal: 'Global',
      scopeChatCustom: 'Custom for this chat',
      scopeFollowGlobal: 'Following global',
      scopeResetBtn: 'Reset',
      scopeResetTip: 'Clear per-chat overrides and follow global defaults',
      scopeChatTip: 'Changes apply only to this conversation',
      scopeGlobalTip: 'Changes apply globally to all conversations without overrides',
      chatLabelNew: 'New chat',
      chatLabelId: 'Chat #{id}',
      chatLabelGem: 'Gem · {id}',
      secCurrentChat: 'This Conversation',
      secGlobalSettings: 'Global Defaults',
      chatEmergencyBtn: 'Stop this chat',
      chatResumeBtn: 'Resume chat',
      btnEmergencyAll: 'Stop All Chats',
      toastChatUpdated: 'Updated settings for this conversation only',
      toastChatReset: 'Conversation reset to global defaults',
      toastEmergencyChatSent: 'Emergency stopped this conversation only',
      toastEmergencyAllSent: 'Emergency stop sent to all Gemini tabs',
      logChatOverrideSet: '🎛️ Chat override: {key} -> {val}',
      logChatOverrideCleared: '↩️ Conversation reset to global defaults',
      logChatEmergencyRestored: '🛑 Restored emergency stop state for this chat',
      logMainWorldRetry: '⚡ Background main-world click escalation: "{label}" ({attempt}/{max})',
      chatNoActiveTab: 'No active chat tab',
      chatOverrideTag: 'Custom',
      chatEmergencyHint: 'Stops only this chat; other chats keep running',
      lblChatEnabled: 'Enable in this chat',
      lblChatAllow: 'Auto Always allow',
      lblChatContinue: 'Auto Continue',
      lblChatBackground: 'Run in background',
      lblChatNotif: 'Stall desktop alerts',
      lblChatRecover: 'Stall auto-resume',
      lblChatModelLock: 'Default model lock',
      hudRowModelLock: 'Model Lock',
      modelUnset: 'Unset',
      modelUnknown: 'Unknown',
      modelPickTip: 'Click to configure or detect default model',
      modelLockPillEnableTip: 'Enable: auto-switch back when model drifts from default',
      modelLockPillDisableTip: 'Disable default model lock',
      modelPanelCurrent: 'Current: {current}',
      modelPanelTarget: 'Default Model',
      modelPanelPlaceholder: 'Model name (e.g. Pro / Thinking / 2.5 Pro)',
      modelPanelSaveBtn: 'Save',
      modelPanelUseCurrentBtn: 'Use Current',
      modelPanelDetectBtn: 'Detect',
      modelPanelSwitchNowBtn: 'Switch Now',
      modelPanelPresetsLabel: 'Presets:',
      modelPanelDetectedLabel: 'Detected on page:',
      modelPanelMismatch: '⚠️ Active model differs from default',
      modelPanelMatched: '✓ Matches default model',
      hudStatusModelSwitching: '🔄 Switching to default model "{model}" ({attempt}/{max})...',
      hudStatusModelSwitched: '✅ Switched to default model "{model}"',
      hudStatusModelChecking: '🔍 Verifying default model "{model}"...',
      hudStatusModelDeferredNarrow: '📐 Narrow window: model check paused (Auto-Allow/Continue active)',
      hudStatusModelManualNarrowHidden: '📐 Model button hidden because window is too narrow; widen and retry',
      breakerReasonModelNotFound: 'Default model "{model}" not found in model menu',
      breakerReasonModelDisabled: 'Default model "{model}" is unavailable or limit reached',
      breakerReasonModelNoSwitcher: 'Model switcher button unavailable (target: "{model}")',
      breakerReasonModelReverted: 'Default model "{model}" kept reverting or cannot stay active',
      breakerReasonModelSwitchFailed: 'Failed to switch to default model "{model}" after retries',
      logModelMismatch: '⚠️ Active model "{current}" ≠ default "{model}", switching back',
      logModelSwitchOpen: '🔄 Opening model menu to switch to "{model}" ({attempt}/{max})',
      logModelSwitched: '✅ Switched to default model: "{model}"',
      logModelVerified: '✅ Verified active model matches default: "{model}"',
      logModelDisabled: '❌ Target model "{model}" unavailable/locked: {reason}',
      logModelNotFound: '⚠️ Target model "{model}" not found in picker',
      logModelNoSwitcher: '⚠️ No usable model switcher button detected (target: "{model}")',
      logModelDeferredNarrow: '📐 Narrow or resizing viewport hid the model button; pausing model check (Auto-Allow/Continue stay active)',
      logModelManualNarrowHidden: '📐 Model button is hidden because the window is too narrow; widen the window and retry (target: "{model}")',
      logModelReverted: '⚠️ Model reverted to "{current}" (expected "{model}", attempt {attempt}/{max})',
      logModelUnavailableWarn: '⚠️ Default model "{model}" temporarily unavailable ({reason}), backing off',
      logModelLockOn: '🔒 Default model lock enabled',
      logModelLockOff: '🔓 Default model lock disabled',
      logPreferredModelSet: '🎯 Default model set to: "{model}"',
      logModelAutoRecorded: '🎯 Recorded "{model}" as default model (will auto-switch back if changed)',
      secModelLock: 'Default Model Lock & Auto-Switch',
      lblModelLockEnable: 'Lock default model (auto-switch back, stop on error if unavailable)',
      lblPreferredModel: 'Default working model (pick a preset or enter any model name)',
      phPreferredModel: 'e.g. Auto, 4 Hydrogen, 4 Neon, 4 Carbon',
      lblThinkingLevel: 'Thinking Level',
      phThinkingLevel: 'e.g. Low, Medium, High, XHigh',
      thinkingLevelAuto: 'Any',
      thinkingLevelUnsupportedHint: 'Managed automatically for this model',
      toastThinkingLevelSet: 'Thinking level set to: {level}',
      toastThinkingLevelAuto: 'Thinking level set to Any (default)',
      toastThinkingLevelClamped: '"{model}" does not support a higher thinking level; adjusted to {level}',
      logThinkingLevelSet: '🧠 Recorded thinking level: "{level}"',
      hudStatusThinkingSwitching: '🧠 Switching thinking level to "{level}"...',
      hudRowThinkingLevel: 'Thinking',
      lblDefaultKeywordsTitle: 'Built-in Keyword Manager (Toggle, Delete, or Restore)',
      lblDefaultKeywordsHint: 'Inspect active built-in & custom keywords; click a chip to disable/enable, or × to delete',
      btnRestoreDefaultKeywords: 'Restore All Defaults',
      secKeywordManager: 'Keyword Detection Manager',
      kwGroupContinue: 'Continue',
      kwGroupContinueDesc: 'Matches bottom-right Continue chips; click a chip to mute/unmute, or × to delete',
      kwGroupAllow: 'Always Allow',
      kwGroupAllowDesc: 'Matches MCP tool approval "Always Allow" buttons',
      kwGroupCompletion: 'Completion',
      kwGroupCompletionDesc: 'Pauses auto-continue when reply signals task completion',
      kwGroupTruncation: 'Truncation',
      kwGroupTruncationDesc: 'Forces auto-continue on truncation or tool-call limit prompts',
      kwGroupQuota: 'Quota / Stop',
      kwGroupQuotaDesc: 'Trips safety circuit breaker on hard rate-limit or quota errors',
      phCustomCompletion: 'e.g. All done, Nothing left',
      phCustomTruncation: 'e.g. Output cut off, Reply continue',
      phCustomQuota: 'e.g. Quota exhausted, Limit exceeded',
      kwSearchPlaceholder: 'Filter keywords in this group...',
      kwAddPlaceholder: 'Add keyword (Enter)',
      kwAddBtn: '+ Add',
      kwRestoreGroupBtn: 'Restore Defaults',
      kwCountSummary: 'Active {active} · Off {disabled} · Deleted {deleted} · Custom {custom}',
      kwChipDisableTip: 'Click to disable this default keyword (stays visible to re-enable)',
      kwChipEnableTip: 'Disabled: click to re-enable this default keyword',
      kwChipDeleteTip: 'Delete this keyword (defaults can be restored anytime)',
      kwChipCustomTag: 'Custom',
      kwEmptyList: 'No matching keywords',
      toastKeywordAdded: 'Added keyword: "{kw}"',
      toastKeywordDisabled: 'Disabled default keyword: "{kw}"',
      toastKeywordEnabled: 'Re-enabled default keyword: "{kw}"',
      toastKeywordDeleted: 'Deleted keyword: "{kw}"',
      toastKeywordsRestored: 'Restored all default keywords for this group',
      toastKeywordDuplicate: 'Keyword "{kw}" already exists',
      lblCurrentDetectedModel: 'Detected active model',
      lblModelMaxRetries: 'Max switch-back retries',
      lblStopOnModelUnavailable: 'Stop with error if target model is unavailable or keeps reverting',
      btnUseCurrentModel: 'Use Current',
      btnDetectModels: 'Detect Models',
      btnSwitchModelNow: '🔄 Switch Now',
      toastModelSetCurrent: 'Default model set to active model: "{model}"',
      toastModelNotDetected: 'Could not detect model on current tab; open a Gemini chat first',
      toastModelDetectedCount: 'Detected {count} models on page',
      toastModelSwitchTriggered: 'Triggered switch check for default model: "{model}"',
      toastModelNoTarget: 'Please set a default model name first',
      toastModelNarrowHidden: 'Model button is hidden because the window is too narrow; widen and retry',
      bgNotifModelErrorTitle: 'Gemini Default Model Unavailable (Stopped)',
      bgNotifModelErrorMsg: '{reason}. Click here to open the Gemini tab.',
      liveModelError: 'Model Error',
      secAdvanced: 'Advanced & Safety Settings',
      lblAutoTypeContinueNoChip: 'Auto-type "Continue" if AI forgets bottom-right reply chip',
      lblMissingChipDelay: 'Missing-chip wait (s)',
      lblMissingChipPrompt: 'Prompt to send when chip is missing',
      phMissingChipPrompt: 'Default: 继续',
      hudStatusMissingChipWaiting: '⏳ No reply chip yet; sending "{prompt}" in {sec}s...',
      hudStatusMissingChipSent: '✍️ No chip shown; auto-sent "{prompt}" ({task}/{max})',
      logMissingChipSent: '✍️ Bottom-right reply chip missing; auto-sent "{prompt}" ({task}/{max})',
      logMissingChipDraftSkip: '⚠️ Unsent draft in composer; skipped auto-sending "{prompt}"',
      modelPresetHint: 'Pick a preset model directly (no fragile DOM scraping)',
      toastOpenPopupFallback: 'Opened detailed settings window',
      hudRowErrorBranch: 'Auto-Branch',
      errorBranchPillEnableTip: 'Enable: auto-start a new branch after >10 consecutive error retries',
      errorBranchPillDisableTip: 'Disable auto-branching on repeated errors (trips breaker instead)',
      lblAutoErrorRecover: 'Auto-detect errors & click retry/reload to continue',
      lblAutoBranchOnError: 'Auto-start a new branch if errors exceed threshold (>10 retries)',
      lblErrorBranchThreshold: 'Consecutive error retries before branch',
      lblMaxErrorBranches: 'Max auto-branches per task',
      lblChatErrorBranch: 'Auto-branch (>10 err)',
      hudStatusErrorRetrying: '🛠️ Error detected, auto-retrying ({count}/{max})...',
      hudStatusErrorBranching: '🌿 Errors exceeded {max} retries; creating new branch...',
      hudStatusErrorBranched: '🌿 Started new branch ({branch}/{maxBranch})',
      logErrorDetectedRetry: '🛠️ Error detected ("{detail}"), clicking retry/reload ({count}/{max})',
      logErrorDetectedContinue: '🛠️ Error detected ("{detail}"), auto-clearing & continuing ({count}/{max})',
      logErrorRecovered: '✅ Error cleared and output resumed; error retry counter reset',
      logErrorBranchStart: '🌿 Consecutive errors exceeded {max} retries; starting a new branch...',
      logErrorBranchSuccess: '🌿 Created new branch via "{method}" ({branch}/{maxBranch})',
      logErrorBranchFailed: '⚠️ Failed to create new branch automatically; stopped safely',
      breakerReasonRepeatedError: 'Repeated errors exceeded {max} retries; stopped safely',
      hudToastContinueTitle: '▶️ Auto-Clicked Continue ({task}/{max})',
      hudToastContinueDetail: 'Clicked "{label}", waiting for Gemini to continue',
      hudToastMissingChipTitle: '✍️ Auto-Sent "{prompt}" ({task}/{max})',
      hudToastMissingChipDetail: 'No chip appeared; typed and sent continuation prompt',
      hudToastAllowTitle: '✅ Auto-Allowed MCP Permission',
      hudToastAllowDetail: 'Clicked "{label}" automatically',
      hudToastModelLockOnTitle: '🔒 Model Lock Enabled',
      hudToastModelLockOnDetail: 'Locked to "{model}"; will auto-switch back if Gemini drifts',
      hudToastModelLockOnUnsetDetail: 'No target yet; pick a preset below or select a model in Gemini',
      hudToastModelLockOffTitle: '🔓 Model Lock Disabled',
      hudToastModelLockOffDetail: 'Paused automatic model checks and switch-backs',
      hudToastModelSetTitle: '🎯 Default Model Set to "{model}"',
      hudToastModelSetDetail: 'Model lock is active and will restore it if changed',
      hudToastModelAutoRecordedTitle: '🎯 Saved "{model}" as Default Model',
      hudToastModelAutoRecordedDetail: 'Will auto-switch back if Gemini drifts; editable anytime in HUD',
      hudToastModelSwitchedTitle: '✅ Restored Default Model "{model}"',
      hudToastModelSwitchedDetail: 'Model matched; automation continues normally',
      hudToastModelNarrowTitle: '📐 Narrow Window: Model Check Paused',
      hudToastModelNarrowDetail: 'Auto-Allow & Auto-Continue stay active; resumes when widened',
      hudToastErrorBranchOnTitle: '🌿 Auto-Branch Enabled',
      hudToastErrorBranchOnDetail: 'After >{max} consecutive error retries, auto-forks a new branch',
      hudToastErrorBranchOffTitle: '🌿 Auto-Branch Disabled',
      hudToastErrorBranchOffDetail: 'Will stop safely after >{max} consecutive error retries',
      hudToastErrorRetryTitle: '🛠️ Error Detected — Auto-Retrying ({count}/{max})',
      hudToastErrorRetryDetail: 'Reloading response to recover automatically',
      hudToastErrorBranchCreatedTitle: '🌿 Created New Branch ({branch}/{maxBranch})',
      hudToastErrorBranchCreatedDetail: 'Opened a fresh branch via "{method}" after repeated errors',
      hudToastStallRecoverTitle: '🔄 Stall Auto-Recovery Sent',
      hudToastStallRecoverDetail: 'Automatically sent "{prompt}" to resume',
      hudToastBreakerTitle: '🛑 Safety Stop Triggered',
      hudToastBreakerDetail: '{reason}',
      hudToastToggleOnTitle: '✅ Enabled "{feature}"',
      hudToastToggleOffTitle: '⏸️ Disabled "{feature}"',
      hudModelStateLockedMatch: '✓ Locked "{target}" · Active: {current}',
      hudModelStateLockedMismatch: '⚠️ Locked "{target}" ≠ Active "{current}"',
      hudModelStateNarrow: '📐 Narrow screen paused (Target: {target})',
      hudModelStateUnset: 'No default model yet (pick a preset or select in Gemini)',
      hudRowSilentAudio: 'Silent Audio',
      lblSilentAudioKeepalive: 'Silent Audio Keepalive (prevents Chrome 5-min background freeze, 100% silent)',
      silentAudioPillEnableTip: 'Plays an inaudible Web Audio track so Chrome does not freeze this tab in the background',
      silentAudioPillDisableTip: 'Turn off Silent Audio Keepalive (the 🔊 tab icon disappears immediately)',
      silentAudioWhyBtn: '? Why audio',
      silentAudioWhyBtnShort: '?',
      silentAudioWhyTip: 'Why does the tab show a 🔊 icon? (Click for details)',
      silentAudioWhyTitle: '🔊 Why does this tab show a 🔊 icon?',
      silentAudioWhyLead: 'This keeps the tab awake in the background with a completely silent track.',
      silentAudioWhyBody1: 'Chrome freezes inactive background tabs after 5 minutes, pausing Gemini. Tabs with active Web Audio are exempt from freezing.',
      silentAudioWhyBody2: 'While enabled, the extension outputs an inaudible 18Hz Web Audio signal that never affects your music or videos. Turning it off or leaving the chat stops it immediately.',
      silentAudioStateActive: '🔊 Active',
      silentAudioStateWaiting: '⏳ Click page',
      silentAudioStateOff: 'Off',
      silentAudioStateUnsupported: 'N/A',
      silentAudioToggleOnBtn: '🔊 Enable Silent Audio',
      silentAudioToggleOffBtn: '🔇 Turn Off Silent Audio',
      silentAudioGotItBtn: 'Got it',
      hudToastSilentAudioOnTitle: '🔊 Silent Audio Keepalive On',
      hudToastSilentAudioOnDetail: 'Silent keepalive active — Chrome will not freeze this tab in the background',
      hudToastSilentAudioWaitingDetail: 'Enabled — click anywhere on the page once to activate silent keepalive',
      hudToastSilentAudioOffTitle: '🔇 Silent Audio Keepalive Off',
      hudToastSilentAudioOffDetail: 'Silent keepalive stopped; the 🔊 tab icon will disappear',
      logSilentAudioOn: '🔊 Silent Audio Keepalive active (prevents Chrome background freeze)',
      logSilentAudioWaiting: '⏳ Silent Audio Keepalive armed; click page once to activate',
      logSilentAudioOff: '🔇 Silent Audio Keepalive stopped',
      guideBtnTitle: 'Open Quick Guide',
      guideBtnLabel: '📖 Guide',
      guideHeaderTitle: '✨ 10-Second Guide',
      guideStepIndicator: 'Step {step} / {total}',
      guideSkipBtn: 'Skip',
      guideNextBtn: 'Next →',
      guideDoneBtn: 'Get Started ✓',
      guideStep1Title: '1. Auto-Allow & Auto-Continue',
      guideStep1Body: 'Clicks MCP "Always allow" and "Continue" automatically so you can multitask.',
      guideStep2Title: '2. "This chat" vs "Global"',
      guideStep2Body: 'Use "This chat" to edit only the current tab, or "Global" for all chats.',
      guideStep3Title: '3. 🔊 Silent Audio Keepalive (Tip)',
      guideStep3Body: 'Chrome freezes background tabs after 5 min. Turn this on to keep running silently.',
      guideStep4Title: '4. Pause or Tweak Anytime',
      guideStep4Body: 'Click "Extension" to pause anytime, or "⚙ Settings" for more options.',
      guideSkipAudioBannerTitle: '💡 Tip: Turn on "🔊 Silent Audio" for Background Runs',
      guideSkipAudioBannerBody: 'Plays an inaudible track so Chrome will not freeze this chat after 5 minutes.',
      guideSkipAudioEnableBtn: '🔊 Enable Silent Audio',
      guideSkipAudioAlreadyOnBtn: '✓ Already On',
      guideSkipAudioDismissBtn: 'Later',
      githubBtnLabel: 'GitHub',
      githubBtnShort: 'GH',
      githubBtnTitle: 'Open GitHub Repository',
      breakerReasonAntiBot: 'Google unusual traffic / CAPTCHA detected — paused automatically; please verify manually and wait before resuming',
      hudStatusHumanPacingWait: '🛡️ Human anti-bot pause ({secs}s)...',
      logAntiBotTripped: '🛡️ Detected unusual traffic / CAPTCHA ("{kw}"); halted immediately'
    },
    ja: {
      langLabel: '日本語',
      hudTitle: 'MCP ヘルパー',
      betaBadge: '4.1.0',
      betaBadgeTitle: '正式リリース版 (4.1.0)',
      hudTitleTip: '左押下ドラッグで移動 · クリックで開閉 · 4.1.0',
      minBtnTitle: '最小化 / 展開',
      themeToggleToLight: 'ライトモードへ切替',
      themeToggleToDark: 'ダークモードへ切替',
      langCycleTip: '言語切替 (简/繁/EN/日)',
      hudRowMaster: '状態',
      hudRowAllow: '常に許可',
      hudRowContinue: '自動続行',
      hudRowBackground: 'バックグラウンド',
      hudRowNotif: 'デスクトップ通知',
      hudRowStallRecover: '停滞自動再開',
      stateRunning: '稼働中',
      statePaused: '停止中',
      stateOn: 'オン',
      stateOff: 'オフ',
      stateForeground: '前面のみ',
      notifPillEnableTip: 'タイムアウト通知を有効にする',
      notifPillDisableTip: 'タイムアウト通知を無効にする',
      stallRecoverPillEnableTip: '停滞タイムアウト時の自動停止＆続行送信を有効にする',
      stallRecoverPillDisableTip: '停滞タイムアウト時の自動停止＆続行送信を無効にする',
      btnForceRecover: '今すぐ再開',
      btnForceRecoverTip: '現在の応答を即座に停止し「{prompt}」を送信',
      popupBtnForceRecover: '⚡ 今すぐ停止して続行送信',
      toastForceRecoverSent: '⚡ 即時停止＆再開を実行しました',
      toastForceRecoverNoTarget: '停止ボタンまたは入力欄が見つかりません',
      hudWaitElapsed: '⏳ 待機中 {elapsed} / 閾値 {limit}分',
      hudWaitConnecting: '⏳ {label} · {elapsed} / {limit}分',
      hudWaitElapsedNoLimit: '⏳ 応答待機中 · {elapsed}',
      hudWaitConnectingNoLimit: '⏳ {label} · {elapsed}',
      hudStatusForceStopping: '⚡ 手動実行：応答を停止して「{prompt}」を送信準備中...',
      logForceRecoverStop: '⚡ 手動実行：応答を停止し「{prompt}」を送信準備中',
      logForceRecoverDirect: '⚡ 手動実行：停止ボタンなし、「{prompt}」を直接送信',
      logForceRecoverSent: '⚡ 手動再開完了：「{prompt}」を送信しました',
      logForceRecoverNoTarget: '⚠️ 停止ボタンや入力欄が見つからないため再開できません',
      liveWaiting: '待機 {elapsed}',
      btnEmergency: '緊急停止',
      btnResetBreaker: '解除',
      btnInspect: '検出',
      btnDetailedSettings: '詳細設定',
      btnDetailedSettingsTip: '右上の完全設定パネルを開く',
      btnLogs: 'ログ',
      hudInit: '初期化中...',
      hudCounts: 'このページ許可 {allow} · 今回 {task}/{max} · 本ページ {daily}/{cap}',
      hudStatusBreaker: '遮断: {reason}',
      hudStatusPaused: '監視一時停止中',
      hudStatusStallFallback: '⚠️ 接続タイムアウト',
      hudStatusGenerating: 'Gemini 生成中（完了後に判定）',
      hudStatusMonitoring: '監視中',
      hudStatusNonChat: 'チャット外ページ（待機中）',
      hudStatusClickedAllow: '自動クリック済: 「{label}」',
      hudStatusClickedContinue: '続行クリック ({task}/{max})',
      hudStatusRetryClick: '再試行クリック「{label}」({attempt}/{max})',
      hudStatusSkippedCompletion: '完了フレーズ「{cue}」を検出、スキップ',
      hudStatusStallMinutes: '⚠️ {mins}分以上進展なし（応答停滞）',
      hudStatusStallStopping: '🔄 {mins}分停滞を検出、応答を停止中...',
      hudStatusStallTyping: '✍️ 「{prompt}」を自然入力中...',
      hudStatusStallPacing: '⏳ 制限回避の自然待機後、「{prompt}」を送信します...',
      hudStatusStallSending: '🔄 「{prompt}」を自動送信して再開中...',
      hudStatusStallRecovered: '🔄 自動停止して「{prompt}」を送信 ({count}/{max})',
      breakerReasonEmergency: '手動緊急停止',
      breakerReasonTaskLimit: '1タスクあたりの続行上限 ({task}/{max})',
      breakerReasonDailyLimit: '1日の続行総上限 ({daily}/{cap})',
      breakerReasonQuotaError: '制限・エラーを検出（「{kw}」）',
      breakerReasonStagnant: '出力進展なし（ループ防止）',
      logsEmpty: '操作ログはありません',
      logsClearBtn: '消去',
      inspectRefreshBtn: '更新',
      inspectFound: '{count} 個のボタンを検出（クリックで追加）：',
      inspectNone: '操作可能なボタンが見つかりません',
      inspectAddAllow: '+許可語',
      inspectAddedAllow: '追加済 ✓',
      inspectAddCont: '+続行語',
      inspectAddedCont: '追加済 ✓',
      logReady: '🚀 Gemini MCP Auto Helper 4.1.0 準備完了',
      logClickedAllow: '✅ 自動クリック[{tag}]: 「{label}」',
      logRetriedAllow: '🔁 バックグラウンド再試行(許可): 「{label}」 ({attempt}/{max})',
      logClickedContinue: '▶️ 自動続行クリック: 「{label}」 ({task}/{max})',
      logRetriedContinue: '🔁 バックグラウンド再試行(続行): 「{label}」 ({attempt}/{max})',
      logSkippedCompletion: '🛡️ 完了フレーズ「{cue}」を検出、「{label}」をスキップ',
      logBreakerTripped: '🛑 回路遮断: {reason}',
      logBreakerCleared: '✅ 遮断を解除しタスクカウントをリセットしました',
      logPromptReset: '💬 新しいプロンプトを検出、今回カウントをリセット',
      logPromptClearBreaker: '新しいメッセージを検出、タスク続行上限をリセット',
      logChatChangedClearBreaker: '会話を切り替え、遮断状態を自動リセット',
      logDailyReset: '日付変更により本日のカウントを自動リセット',
      logLimitClearDaily: '本日カウント消去または上限引き上げにより遮断解除',
      logLimitClearTask: 'タスク上限引き上げにより遮断解除',
      logStallTriggered: '🔔 {mins}分以上進展なしのためデスクトップ通知を送信',
      logStallRecovered: '✅ 接続・生成が回復、停滞アラートを解除',
      logStallProgress: '✅ 新しい出力を検出、停滞アラートを解除',
      logStallRecoverStop: '🔄 {mins}分以上停滞のため応答を自動停止し「{prompt}」を送信準備中',
      logStallRecoverConfirmCancel: '🛑 生成キャンセル確認ダイアログを検出、「{label}」を自動クリック',
      logStallRecoverDirect: '🔄 {mins}分以上停滞（停止ボタンなし）、「{prompt}」を直接送信',
      logStallRecoverSent: '🔄 停滞自動再開完了：「{prompt}」を送信しました ({count}/{max})',
      logStallRecoverDraftSkip: '⚠️ 入力欄に未送信テキストがあるため「{prompt}」の自動送信をスキップ',
      logStallRecoverFailed: '⚠️ 停滞自動再開を完了できませんでした（入力欄未検出または停止失敗）',
      logStallRecoverLimit: '⚠️ 1タスクあたりの停滞自動再開上限 ({count}/{max}) に達しました',
      logStallRecoverOn: '🔄 停滞時の自動停止＆再開を有効にしました',
      logStallRecoverOff: '🔄 停滞時の自動停止＆再開を無効にしました',
      logAddedAllowKw: '➕ カスタム許可語を追加: 「{text}」',
      logAddedContKw: '➕ カスタム続行語を追加: 「{text}」',
      tagAlwaysAllow: '常に許可',
      tagSingleAllow: '許可',
      popupTitle: 'Gemini MCP ヘルパー',
      popupSubtitle: 'バックグラウンド対応 · 候補欠落時の自動送信 · プリセット固定',
      popupBetaNotice: '✅ 正式リリース版 (4.1.0)',
      popupMasterTitle: 'マスタースイッチ',
      popupThemeLight: '☀️ ライト',
      popupThemeDark: '🌙 ダーク',
      popupStatAllow: '本日の許可',
      popupStatContinue: '本日の続行',
      popupStatLive: '現在状態',
      livePending: '確認中',
      liveNeedsReload: 'Geminiを更新',
      liveNoTab: 'Gemini未起動',
      liveTripped: '遮断中',
      livePaused: '一時停止',
      liveStall: '応答停滞',
      liveStandby: '待機中',
      liveBgReady: 'BG待機中',
      liveMonitoring: '監視中',
      secCore: 'コア自動化',
      lblAutoAllow: 'MCP「常に許可」を自動クリック',
      lblPreferAlways: '「常に許可」を優先（推奨）',
      lblFallbackSingle: '常に許可がない場合「1回許可」を実行',
      lblAutoContinue: '下部の「続行 / Yes」を自動クリック',
      lblBgMode: 'バックグラウンド/最小化時も継続実行',
      lblPreventDiscard: 'Chromeのタブ休止（破棄）を防止',
      lblShowHud: 'GeminiページにフローティングHUDを表示',
      secBreaker: '6層クォータ保護サーキットブレーカー',
      lblMaxTask: '1タスクあたりの続行上限',
      lblDailyCap: '1日の続行総上限 (0=無制限)',
      lblCooldown: '続行クールダウン (秒)',
      lblSettle: '出力安定待機 (秒)',
      lblStopCompletion: '完了フレーズ検出時は続行をスキップ',
      lblStopStagnant: '出力停滞・重複時に自動遮断',
      lblStopQuota: '制限・エラー表示時に即時遮断',
      lblHumanPacing: '人間らしい操作ペース（ランダム遅延＋逐次入力で制限リスク低減）',
      secNotif: 'デスクトップ停滞アラート通知',
      btnNotifOn: '通知：オン',
      btnNotifOff: '通知：オフ',
      lblStallEnable: '接続・生成タイムアウト時にデスクトップ通知',
      lblStallMinutes: '停滞アラート閾値 (分)',
      lblStallRecoverEnable: '停滞タイムアウト時に自動停止して続行メッセージを送信',
      lblStallRecoverMinutes: '自動再開の待機閾値 (分)',
      lblStallRecoverMax: '1タスク最大自動再開回数',
      lblStallRecoverPrompt: '再接続時のカスタム送信文言',
      phStallRecoverPrompt: '既定：继续，刚才mcp连接断开了',
      btnTestNotif: '通知テスト',
      secCustom: 'カスタムキーワード（改行・カンマ区切り）',
      lblCustomAllow: '追加の「常に許可」キーワード',
      phCustomAllow: '例：常に同意、ツールを許可',
      lblCustomCont: '追加の「続行」キーワード',
      phCustomCont: '例：次へ進む、続けて',
      btnResetStats: 'カウントリセット',
      btnResetHudPos: 'HUD位置リセット',
      btnDefaults: '初期設定に戻す',
      btnSave: '設定を保存',
      toastSaved: '設定を保存しGeminiタブへ同期しました',
      toastSavedBtn: '設定を保存しました',
      toastEnabledOn: '自動アシスタントを有効にしました',
      toastEnabledOff: '自動アシスタントを一時停止しました',
      toastSynced: '設定をリアルタイム同期しました',
      toastNotifOn: 'デスクトップ通知を有効にしました',
      toastNotifOff: 'デスクトップ通知をオフにしました',
      toastThemeLight: 'ライトモードに切り替えました',
      toastThemeDark: 'ダークモードに切り替えました',
      toastLangChanged: '表示言語を切り替えました',
      toastHudPosReset: 'HUDの位置をデフォルトに戻しました',
      toastTestNotifUnsupported: 'この環境では通知を利用できません',
      toastTestNotifFailed: '通知送信に失敗しました。権限をご確認ください',
      toastTestNotifSent: 'テスト通知を送信しました',
      toastDefaultsRestored: '安全な初期設定に戻しました',
      toastEmergencySent: 'Geminiタブへ緊急停止を送信しました',
      toastNeedsReload: 'GeminiタブをF5で再読み込みしてください',
      toastNoGeminiTab: '開いているGeminiタブが見つかりません',
      toastBreakerReset: '遮断を解除しタスクカウントをリセットしました',
      toastStatsReset: '本日の統計をリセットしました',
      bgNotifStallTitle: 'Geminiの接続が{mins}分以上停滞しています',
      bgNotifStallMsg: '{mins}分以上新しい出力がありません。クリックして該当のGeminiタブへ移動します。',
      bgNotifTestTitle: 'KenEasy Gemini MCP ヘルパー · 通知テスト',
      bgNotifTestMsg: '応答がタイムアウトした際にこのような通知が表示されます。クリックでタブへ移動します。',
      bgNotifBreakerTitle: 'Gemini MCP ヘルパーが安全遮断しました',
      bgNotifBreakerMsg: '{reason}。クリックして該当のGeminiタブを確認します。',
      scopeChat: 'この会話',
      scopeGlobal: '全体設定',
      scopeChatCustom: 'この会話の個別設定',
      scopeFollowGlobal: '全体設定を継承',
      scopeResetBtn: '全体に戻す',
      scopeResetTip: 'この会話の個別設定を解除して全体設定に戻す',
      scopeChatTip: 'この会話のみに独立して設定を適用します',
      scopeGlobalTip: '個別設定のない全会話に共通の既定値を変更します',
      chatLabelNew: '新しい会話',
      chatLabelId: '会話 #{id}',
      chatLabelGem: 'Gem · {id}',
      secCurrentChat: '現在の会話を個別制御',
      secGlobalSettings: '全体の既定設定',
      chatEmergencyBtn: 'この会話を停止',
      chatResumeBtn: 'この会話を再開',
      btnEmergencyAll: '全会話を停止',
      toastChatUpdated: 'この会話の個別設定を更新しました',
      toastChatReset: 'この会話を全体の既定設定に戻しました',
      toastEmergencyChatSent: 'この会話のみ緊急停止しました（他の会話は継続）',
      toastEmergencyAllSent: '全Geminiタブに緊急停止を送信しました',
      logChatOverrideSet: '🎛️ 会話個別設定：{key} -> {val}',
      logChatOverrideCleared: '↩️ この会話を全体設定に戻しました',
      logChatEmergencyRestored: '🛑 この会話の緊急停止状態を復元しました',
      logMainWorldRetry: '⚡ バックグラウンドMain Worldクリック昇格：「{label}」 ({attempt}/{max})',
      chatNoActiveTab: 'アクティブな会話なし',
      chatOverrideTag: '個別',
      chatEmergencyHint: 'この会話のみ停止（他の会話は継続）',
      lblChatEnabled: 'この会話で有効',
      lblChatAllow: '常に許可',
      lblChatContinue: '自動続行',
      lblChatBackground: 'バックグラウンド',
      lblChatNotif: '停滞通知',
      lblChatRecover: '停滞自動再開',
      lblChatModelLock: '既定モデル固定',
      hudRowModelLock: '既定モデル',
      modelUnset: '未設定',
      modelUnknown: '未検出',
      modelPickTip: 'クリックして既定モデルを設定・検出',
      modelLockPillEnableTip: 'オン：モデルが切り替わったら既定モデルへ自動復帰',
      modelLockPillDisableTip: '既定モデル固定をオフにする',
      modelPanelCurrent: '現在モデル：{current}',
      modelPanelTarget: '既定モデル',
      modelPanelPlaceholder: 'モデル名を入力（例：Pro / Thinking / 2.5 Pro）',
      modelPanelSaveBtn: '保存',
      modelPanelUseCurrentBtn: '現在を使用',
      modelPanelDetectBtn: '一覧検出',
      modelPanelSwitchNowBtn: '今すぐ切替',
      modelPanelPresetsLabel: 'プリセット：',
      modelPanelDetectedLabel: 'ページ検出：',
      modelPanelMismatch: '⚠️ 現在のモデルが既定と異なります',
      modelPanelMatched: '✓ 既定モデルと一致しています',
      hudStatusModelSwitching: '🔄 既定モデル「{model}」へ切替中 ({attempt}/{max})...',
      hudStatusModelSwitched: '✅ 既定モデル「{model}」へ切り替えました',
      hudStatusModelChecking: '🔍 既定モデル「{model}」を確認中...',
      hudStatusModelDeferredNarrow: '📐 画面が狭いためモデル確認を保留中（自動許可/続行は稼働中）',
      hudStatusModelManualNarrowHidden: '📐 ウィンドウが狭すぎてモデルボタンが非表示です。広げて再試行してください',
      breakerReasonModelNotFound: 'モデル一覧に既定モデル「{model}」が見つかりません',
      breakerReasonModelDisabled: '既定モデル「{model}」は現在利用不可/上限到達です',
      breakerReasonModelNoSwitcher: 'モデル切替ボタンが見つかりません（対象：「{model}」）',
      breakerReasonModelReverted: '既定モデル「{model}」が繰り返し戻されるため維持できません',
      breakerReasonModelSwitchFailed: '再試行後も既定モデル「{model}」へ切り替えられませんでした',
      logModelMismatch: '⚠️ 現在モデル「{current}」≠ 既定「{model}」、自動切替を開始',
      logModelSwitchOpen: '🔄 モデルメニューを開いて「{model}」へ切替試行 ({attempt}/{max})',
      logModelSwitched: '✅ 既定モデルへ切り替えました：「{model}」',
      logModelVerified: '✅ 現在のモデルが既定と一致することを確認：「{model}」',
      logModelDisabled: '❌ 対象モデル「{model}」は利用不可/ロック中：{reason}',
      logModelNotFound: '⚠️ モデルメニューに「{model}」が見つかりません',
      logModelNoSwitcher: '⚠️ 有効なモデル切替ボタンが検出できません（対象：「{model}」）',
      logModelDeferredNarrow: '📐 ウィンドウが狭いかリサイズ中のためモデル切替ボタンが非表示です。モデル確認を一時保留します（自動許可/続行は継続）',
      logModelManualNarrowHidden: '📐 ウィンドウが狭すぎるためモデル切替ボタンが非表示です。ウィンドウを広げて再試行してください（対象：「{model}」）',
      logModelReverted: '⚠️ モデルが「{current}」に戻されました（既定「{model}」、{attempt}/{max}）',
      logModelUnavailableWarn: '⚠️ 既定モデル「{model}」が一時的に利用不可（{reason}）、待機後に再試行',
      logModelLockOn: '🔒 既定モデル固定を有効にしました',
      logModelLockOff: '🔓 既定モデル固定を無効にしました',
      logPreferredModelSet: '🎯 既定モデルを設定しました：「{model}」',
      logModelAutoRecorded: '🎯 「{model}」の選択を検出し既定モデルとして自動記録しました（切替時は自動復帰）',
      secModelLock: '既定モデル固定と自動切替',
      lblModelLockEnable: '既定モデル固定を有効化（変化時に自動復帰、不可時はエラー停止）',
      lblPreferredModel: '既定の作業モデル（プリセット選択または自由入力）',
      phPreferredModel: '例：Auto、4 Hydrogen、4 Neon、4 Carbon',
      lblThinkingLevel: '思考レベル（Thinking Level）',
      phThinkingLevel: '例：Low、Medium、High、XHigh',
      thinkingLevelAuto: '指定なし',
      thinkingLevelUnsupportedHint: 'このモデルは思考レベルが自動管理されます',
      toastThinkingLevelSet: '思考レベルを設定しました：{level}',
      toastThinkingLevelAuto: '思考レベルを指定なし（既定）にしました',
      toastThinkingLevelClamped: '「{model}」は上位思考レベル非対応のため {level} に調整しました',
      logThinkingLevelSet: '🧠 思考レベルを記録しました：「{level}」',
      hudStatusThinkingSwitching: '🧠 思考レベルを「{level}」へ切替中...',
      hudRowThinkingLevel: '思考レベル',
      lblDefaultKeywordsTitle: '内蔵キーワード管理（個別オフ・削除・復元）',
      lblDefaultKeywordsHint: '有効な内蔵・カスタム語句を確認；クリックで無効/有効切替、×で削除',
      btnRestoreDefaultKeywords: '既定語句をすべて復元',
      secKeywordManager: '検出キーワード可視化管理',
      kwGroupContinue: '続行語句',
      kwGroupContinueDesc: '右下の続行候補ボタンを検出；クリックで無効化、×で既定語句を削除',
      kwGroupAllow: '常に許可',
      kwGroupAllowDesc: 'MCPツール承認の「常に許可」ボタンを検出',
      kwGroupCompletion: '完了停止',
      kwGroupCompletionDesc: '応答に完了語句がある場合は自動続行を一時停止',
      kwGroupTruncation: '途中再開',
      kwGroupTruncationDesc: 'ツール上限や出力途切れ検出時に優先して自動続行',
      kwGroupQuota: '制限遮断',
      kwGroupQuotaDesc: '利用制限・クォータ超過検出時に即時安全停止',
      phCustomCompletion: '例：すべて終了、作業完了',
      phCustomTruncation: '例：出力が途切れました、続けてと返信',
      phCustomQuota: '例：上限に達しました、クォータ超過',
      kwSearchPlaceholder: 'このグループのキーワードを検索...',
      kwAddPlaceholder: '新しいキーワードを入力（Enter）',
      kwAddBtn: '+ 追加',
      kwRestoreGroupBtn: '既定語句を復元',
      kwCountSummary: '有効 {active} · 無効 {disabled} · 削除 {deleted} · 追加 {custom}',
      kwChipDisableTip: 'クリックして既定語句を一時無効化（いつでも再有効化可能）',
      kwChipEnableTip: '無効中：クリックして既定語句を再有効化',
      kwChipDeleteTip: 'このキーワードを削除（既定語句は復元可能）',
      kwChipCustomTag: '追加',
      kwEmptyList: '一致するキーワードがありません',
      toastKeywordAdded: 'キーワードを追加しました：「{kw}」',
      toastKeywordDisabled: '既定語句を無効化しました：「{kw}」',
      toastKeywordEnabled: '既定語句を再有効化しました：「{kw}」',
      toastKeywordDeleted: 'キーワードを削除しました：「{kw}」',
      toastKeywordsRestored: 'このグループの既定キーワードをすべて復元しました',
      toastKeywordDuplicate: 'キーワード「{kw}」は既に存在します',
      lblCurrentDetectedModel: 'ページ現在モデル',
      lblModelMaxRetries: '切替失敗の再試行上限',
      lblStopOnModelUnavailable: '対象モデルが利用不可・戻され続ける場合はエラー停止する',
      btnUseCurrentModel: '現在モデルを使用',
      btnDetectModels: 'モデル検出',
      btnSwitchModelNow: '🔄 今すぐ切替',
      toastModelSetCurrent: '既定モデルを現在のモデルに設定しました：「{model}」',
      toastModelNotDetected: '現在のページからモデルを検出できませんでした',
      toastModelDetectedCount: 'ページから {count} 件のモデルを検出しました',
      toastModelSwitchTriggered: '既定モデル「{model}」への確認・切替を開始しました',
      toastModelNoTarget: '先に既定モデル名を設定してください',
      toastModelNarrowHidden: 'ウィンドウが狭すぎてモデルボタンが非表示です。広げて再試行してください',
      bgNotifModelErrorTitle: 'Gemini 既定モデル利用不可のため停止',
      bgNotifModelErrorMsg: '{reason}。クリックして該当のGeminiタブを確認します。',
      liveModelError: 'モデル異常停止',
      secAdvanced: '詳細・安全設定',
      lblAutoTypeContinueNoChip: '右下の候補ボタンが出ない時に自動で「続行」を送信',
      lblMissingChipDelay: '候補待機時間 (秒)',
      lblMissingChipPrompt: '候補欠落時に送信するテキスト',
      phMissingChipPrompt: '既定：继续',
      hudStatusMissingChipWaiting: '⏳ 右下候補なし、{sec}秒後に「{prompt}」を自動送信...',
      hudStatusMissingChipSent: '✍️ 候補欠落のため「{prompt}」を自動送信 ({task}/{max})',
      logMissingChipSent: '✍️ 右下の候補ボタン未表示のため「{prompt}」を自動送信 ({task}/{max})',
      logMissingChipDraftSkip: '⚠️ 入力欄に未送信の下書きがあるため「{prompt}」の自動送信をスキップ',
      modelPresetHint: 'プリセットから既定モデルを選択（自動取得による文字化けを防止）',
      toastOpenPopupFallback: '詳細設定ウィンドウを開きました',
      hudRowErrorBranch: 'エラー新分岐',
      errorBranchPillEnableTip: 'オン：連続エラー再試行が閾値（既定10回）を超えたら自動で新分岐から続行',
      errorBranchPillDisableTip: 'エラー超過時の自動分岐をオフにする（超過時は安全停止）',
      lblAutoErrorRecover: 'エラーを自動検出して再読込/リトライで続行',
      lblAutoBranchOnError: '連続エラー再試行が閾値（10回超）を超えたら自動で新分岐を作成',
      lblErrorBranchThreshold: '新分岐を作成する連続エラー閾値 (回)',
      lblMaxErrorBranches: '1タスクあたりの最大自動分岐回数',
      lblChatErrorBranch: '超過エラー自動分岐',
      hudStatusErrorRetrying: '🛠️ エラー検出、自動リトライ中 ({count}/{max})...',
      hudStatusErrorBranching: '🌿 連続エラーが {max} 回を超過、新しい分岐を作成中...',
      hudStatusErrorBranched: '🌿 新しい分岐から続行しました ({branch}/{maxBranch})',
      logErrorDetectedRetry: '🛠️ エラー検出（「{detail}」）、リトライ/再読込をクリック ({count}/{max})',
      logErrorDetectedContinue: '🛠️ エラー検出（「{detail}」）、解除して続行を送信 ({count}/{max})',
      logErrorRecovered: '✅ エラーが解消して通常応答に戻りました（カウンターリセット）',
      logErrorBranchStart: '🌿 連続エラーが {max} 回を超過、新しい分岐を自動作成します...',
      logErrorBranchSuccess: '🌿 「{method}」で新しい分岐を作成して続行 ({branch}/{maxBranch})',
      logErrorBranchFailed: '⚠️ 自動で新しい分岐を作成できなかったため安全停止しました',
      breakerReasonRepeatedError: '連続エラー再試行が {max} 回を超えても回復せず安全停止しました',
      hudToastContinueTitle: '▶️ 続行を自動クリック ({task}/{max})',
      hudToastContinueDetail: '「{label}」をクリックしました。Gemini の応答を待機中',
      hudToastMissingChipTitle: '✍️ 「{prompt}」を自動送信 ({task}/{max})',
      hudToastMissingChipDetail: '候補チップ未表示のため続行プロンプトを自動送信しました',
      hudToastAllowTitle: '✅ MCP 権限を自動許可',
      hudToastAllowDetail: '「{label}」を自動クリックしました',
      hudToastModelLockOnTitle: '🔒 既定モデル固定をオン',
      hudToastModelLockOnDetail: '「{model}」を固定中。他モデルに変わると自動復帰します',
      hudToastModelLockOnUnsetDetail: '未設定です。下のプリセットまたは Gemini で選択すると固定されます',
      hudToastModelLockOffTitle: '🔓 既定モデル固定をオフ',
      hudToastModelLockOffDetail: 'モデルの自動確認・自動復帰を一時停止します',
      hudToastModelSetTitle: '🎯 既定モデルを「{model}」に設定',
      hudToastModelSetDetail: 'モデル固定が有効になり、変化時に自動復帰します',
      hudToastModelAutoRecordedTitle: '🎯 既定モデル「{model}」を自動記録',
      hudToastModelAutoRecordedDetail: '他モデルに変わると自動復帰します（HUD でいつでも変更可）',
      hudToastModelSwitchedTitle: '✅ 既定モデル「{model}」へ復帰',
      hudToastModelSwitchedDetail: 'モデル一致を確認し、自動処理を継続します',
      hudToastModelNarrowTitle: '📐 画面が狭いためモデル確認を保留',
      hudToastModelNarrowDetail: '自動許可・自動続行は継続中。幅を広げると自動再開します',
      hudToastErrorBranchOnTitle: '🌿 エラー新分岐をオン',
      hudToastErrorBranchOnDetail: '連続エラー再試行が {max} 回を超えると自動で新分岐を作成します',
      hudToastErrorBranchOffTitle: '🌿 エラー新分岐をオフ',
      hudToastErrorBranchOffDetail: '連続エラーが {max} 回を超えると安全停止します',
      hudToastErrorRetryTitle: '🛠️ エラー検出・自動再試行 ({count}/{max})',
      hudToastErrorRetryDetail: '応答の再読み込みで自動回復を試みています',
      hudToastErrorBranchCreatedTitle: '🌿 新分岐を自動作成 ({branch}/{maxBranch})',
      hudToastErrorBranchCreatedDetail: '連続エラー超過のため「{method}」で新分岐を開始しました',
      hudToastStallRecoverTitle: '🔄 停止から自動復旧を送信',
      hudToastStallRecoverDetail: '「{prompt}」を自動送信して再開しました',
      hudToastBreakerTitle: '🛑 安全停止が作動しました',
      hudToastBreakerDetail: '{reason}',
      hudToastToggleOnTitle: '✅ 「{feature}」をオン',
      hudToastToggleOffTitle: '⏸️ 「{feature}」をオフ',
      hudModelStateLockedMatch: '✓ 固定「{target}」· 現在：{current}',
      hudModelStateLockedMismatch: '⚠️ 固定「{target}」≠ 現在「{current}」',
      hudModelStateNarrow: '📐 狭幅のため保留中（対象：{target}）',
      hudModelStateUnset: '既定モデル未設定（プリセットまたは Gemini で選択）',
      hudRowSilentAudio: '無音スリープ防止',
      lblSilentAudioKeepalive: '無音キープアライブ音声（Chrome の5分後バックグラウンド凍結を防止・完全無音）',
      silentAudioPillEnableTip: '聞こえない Web Audio 無音トラックで Chrome のバックグラウンド凍結を防ぎます',
      silentAudioPillDisableTip: '無音キープアライブをオフ（タブの 🔊 アイコンはすぐ消えます）',
      silentAudioWhyBtn: '? なぜ音声?',
      silentAudioWhyBtnShort: '?',
      silentAudioWhyTip: 'タブに 🔊 アイコンが表示される理由（クリックで表示）',
      silentAudioWhyTitle: '🔊 タブに 🔊 アイコンが出る理由',
      silentAudioWhyLead: 'Chrome のバックグラウンド凍結を防ぐための完全無音トラックです。',
      silentAudioWhyBody1: 'Chrome は裏画面で 5 分経過したタブを自動凍結しますが、音声再生中のタブは凍結対象外になります。',
      silentAudioWhyBody2: 'Web Audio で聞こえない 18Hz の無音信号を出力するため、音楽や動画の邪魔になりません。オフにするかページを離れると即停止します。',
      silentAudioStateActive: '🔊 稼働中',
      silentAudioStateWaiting: '⏳ 画面クリックで起動',
      silentAudioStateOff: 'オフ',
      silentAudioStateUnsupported: '非対応',
      silentAudioToggleOnBtn: '🔊 無音スリープ防止をオン',
      silentAudioToggleOffBtn: '🔇 無音スリープ防止をオフ',
      silentAudioGotItBtn: 'わかりました',
      hudToastSilentAudioOnTitle: '🔊 「無音スリープ防止」をオン',
      hudToastSilentAudioOnDetail: '無音キープアライブ稼働中 — バックグラウンドでも凍結されません',
      hudToastSilentAudioWaitingDetail: 'オンにしました。ページ内を1回クリックすると稼働します',
      hudToastSilentAudioOffTitle: '🔇 「無音スリープ防止」をオフ',
      hudToastSilentAudioOffDetail: '無音キープアライブを停止しました。🔊 アイコンは消えます',
      logSilentAudioOn: '🔊 無音キープアライブを開始（Chrome バックグラウンド凍結を防止）',
      logSilentAudioWaiting: '⏳ 無音キープアライブ待機中（ページクリックで自動起動）',
      logSilentAudioOff: '🔇 無音キープアライブを停止しました',
      guideBtnTitle: 'かんたんガイドを開く',
      guideBtnLabel: '📖 ガイド',
      guideHeaderTitle: '✨ 10秒ガイド',
      guideStepIndicator: 'ステップ {step} / {total}',
      guideSkipBtn: 'スキップ (Skip)',
      guideNextBtn: '次へ →',
      guideDoneBtn: 'はじめる ✓',
      guideStep1Title: '1. 自動許可 & 自動続行',
      guideStep1Body: 'MCP の「常に許可」と「続行」を自動クリックします。',
      guideStep2Title: '2. 「この会話」と「全体既定」',
      guideStep2Body: '「この会話」はこのタブだけ、「全体既定」は全チャットに反映されます。',
      guideStep3Title: '3. 🔊 無音スリープ防止（おすすめ）',
      guideStep3Body: '裏画面 5 分での Chrome 凍結を、完全無音の保活トラックで防ぎます。',
      guideStep4Title: '4. いつでも一時停止・調整',
      guideStep4Body: '「状態」からすぐ一時停止でき、「⚙ 詳細設定」で細かく調整できます。',
      guideSkipAudioBannerTitle: '💡 裏画面での停止対策に「🔊 無音スリープ防止」',
      guideSkipAudioBannerBody: '完全無音の保活トラックで、Chrome による 5 分後のタブ凍結を防ぎます。',
      guideSkipAudioEnableBtn: '🔊 無音スリープ防止をオン',
      guideSkipAudioAlreadyOnBtn: '✓ オン済み',
      guideSkipAudioDismissBtn: 'あとで',
      githubBtnLabel: 'GitHub',
      githubBtnShort: 'GH',
      githubBtnTitle: 'GitHub リポジトリを開く',
      breakerReasonAntiBot: 'Google の異常トラフィック / CAPTCHA を検出したため即停止しました。手動確認後しばらく待ってから再開してください',
      hudStatusHumanPacingWait: '🛡️ 人間ペース待機中 ({secs}s)...',
      logAntiBotTripped: '🛡️ 異常トラフィック / CAPTCHA（「{kw}」）を検出したため自動化を停止しました'
    }
  };

  function resolveLanguage(lang) {
    return SUPPORTED_LANGUAGES.indexOf(lang) >= 0 ? lang : DEFAULT_SETTINGS.language;
  }

  function resolveTheme(theme) {
    return SUPPORTED_THEMES.indexOf(theme) >= 0 ? theme : DEFAULT_SETTINGS.theme;
  }

  function t(lang, key, vars) {
    const code = resolveLanguage(lang);
    const dict = UI_I18N[code] || UI_I18N['zh-CN'];
    let text = Object.prototype.hasOwnProperty.call(dict, key)
      ? dict[key]
      : (UI_I18N['zh-CN'][key] || key);
    if (vars && typeof vars === 'object') {
      for (const k of Object.keys(vars)) {
        text = text.split(`{${k}}`).join(String(vars[k]));
      }
    }
    return text;
  }

  function formatWaitDuration(ms, lang) {
    const num = Number(ms);
    const validMs = Number.isFinite(num) && num > 0 ? num : 0;
    const totalSec = Math.max(0, Math.floor(validMs / 1000));
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    const code = resolveLanguage(lang);
    if (code === 'en') {
      return mins > 0 ? `${mins}m ${String(secs).padStart(2, '0')}s` : `${secs}s`;
    }
    return mins > 0 ? `${mins}分${String(secs).padStart(2, '0')}秒` : `${secs}秒`;
  }

  function getTodayKey(date) {
    const d = date instanceof Date ? date : new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function clampNumber(val, fallback, min, max) {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, Math.round(n)));
  }

  function sanitizePromptText(val, fallback) {
    if (typeof val !== 'string') return fallback;
    const cleaned = val.replace(/[\r\n]+/g, ' ').trim();
    if (!cleaned) return fallback;
    return cleaned.slice(0, 200);
  }

  function sanitizeModelName(val, fallback) {
    if (typeof val !== 'string') return typeof fallback === 'string' ? fallback : '';
    const cleaned = val
      .replace(/[\u200B-\u200D\uFEFF]/g, '')
      .replace(/[\r\n]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!cleaned || DANGEROUS_OBJECT_KEYS.has(cleaned.toLowerCase())) {
      return typeof fallback === 'string' ? fallback : '';
    }
    return cleaned.slice(0, 80);
  }

  const MODEL_UPSELL_KEYWORDS = [
    'upgrade',
    'subscribe',
    'get gemini',
    'try gemini advanced',
    'google ai plan',
    'google one',
    'start trial',
    'learn more',
    '升级',
    '升級',
    '开通',
    '開通',
    '订阅',
    '訂閱',
    '了解更多',
    'アップグレード',
    '詳細を見る',
    'プランを変更'
  ];

  function normalizeModelName(str) {
    if (typeof str !== 'string') return '';
    return stripEdgePunctuation(str)
      .replace(/[▾▼⌄›>]+$/g, '')
      .replace(/[·•|｜/／–—]+/g, ' ')
      .replace(/\b(\d+)\.0\b/g, '$1')
      .replace(/\b(4)\s*[-_]\s*(hydrogen|neon|argon|carbon)\b/gi, '$1 $2')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function stripGeminiBrandPrefix(norm) {
    if (!norm) return '';
    return norm.replace(/^gemini\s+/i, '').trim();
  }

  function getModelAliasGroupIndex(norm) {
    if (!norm) return -1;
    const bare = stripGeminiBrandPrefix(norm);
    for (let i = 0; i < MODEL_ALIAS_GROUPS.length; i++) {
      if (MODEL_ALIAS_GROUPS[i].indexOf(bare) >= 0) return i;
    }
    return -1;
  }

  function getLeadingModelAliasGroupIndex(norm) {
    if (!norm) return -1;
    const bare = stripGeminiBrandPrefix(norm);
    for (let i = 0; i < MODEL_ALIAS_GROUPS.length; i++) {
      for (const alias of MODEL_ALIAS_GROUPS[i]) {
        if (bare === alias) return i;
        if (isAsciiWord(alias)) {
          try {
            const re = new RegExp(`^${escapeRegex(alias)}(?:$|[^a-z0-9_])`, 'i');
            if (re.test(bare)) return i;
          } catch (_) {
            if (bare.startsWith(alias + ' ')) return i;
          }
        } else if (bare.startsWith(alias)) {
          return i;
        }
      }
    }
    return -1;
  }

  function hasWordBoundaryMatch(haystack, needle) {
    if (!haystack || !needle) return false;
    if (needle.length > 80) return haystack.includes(needle);
    if (isAsciiWord(needle)) {
      try {
        const re = new RegExp(`(?:^|[^a-z0-9_])${escapeRegex(needle)}(?:$|[^a-z0-9_])`, 'i');
        return re.test(haystack);
      } catch (_) {
        return haystack.includes(needle);
      }
    }
    return haystack.includes(needle);
  }

  function startsWithWordBoundary(haystack, needle) {
    if (!haystack || !needle) return false;
    if (needle.length > 80) return haystack.startsWith(needle);
    if (isAsciiWord(needle)) {
      try {
        const re = new RegExp(`^${escapeRegex(needle)}(?:$|[^a-z0-9_])`, 'i');
        return re.test(haystack);
      } catch (_) {
        return haystack.startsWith(needle);
      }
    }
    return haystack.startsWith(needle);
  }

  function getThinkingLevelGroupIndex(norm) {
    if (!norm) return -1;
    // Check exact match first
    for (let i = 0; i < THINKING_LEVEL_ALIAS_GROUPS.length; i++) {
      if (THINKING_LEVEL_ALIAS_GROUPS[i].indexOf(norm) >= 0) return i;
    }
    return -1;
  }

  function hasStandaloneCjkToken(haystack, ch) {
    if (!haystack || !ch) return false;
    if (haystack === ch) return true;
    try {
      const re = new RegExp(`(?:^|[\\s(（\\[·•:/\\-|])${escapeRegex(ch)}(?:$|[\\s)）\\]·•:/\\-|])`);
      return re.test(haystack);
    } catch (_) {
      return false;
    }
  }

  function detectThinkingLevelGroupInText(norm) {
    if (!norm) return -1;
    // Scan from highest specificity (XHigh -> High -> Medium -> Low) so "Extra High" never resolves to "High"
    for (let i = THINKING_LEVEL_ALIAS_GROUPS.length - 1; i >= 0; i--) {
      for (const alias of THINKING_LEVEL_ALIAS_GROUPS[i]) {
        // Single CJK chars ('低', '中', '高') must stand alone (never match inside '思考中', '高速', '高级', etc.)
        if (!isAsciiWord(alias) && alias.length === 1) {
          if (hasStandaloneCjkToken(norm, alias)) return i;
          continue;
        }
        if (hasWordBoundaryMatch(norm, alias)) return i;
      }
    }
    return -1;
  }

  function scoreThinkingLevelMatch(candidateTitle, candidateFullText, targetLevel) {
    const targetNorm = normalizeModelName(targetLevel);
    const titleNorm = normalizeModelName(candidateTitle);
    const fullNorm = normalizeModelName(candidateFullText || candidateTitle);
    if (!targetNorm || (!titleNorm && !fullNorm)) return 0;

    const targetGroup = getThinkingLevelGroupIndex(targetNorm);
    const titleGroup = getThinkingLevelGroupIndex(titleNorm);

    if (titleNorm && titleNorm === targetNorm) return 100;
    if (targetGroup >= 0 && titleGroup >= 0) {
      return targetGroup === titleGroup ? 95 : 0;
    }

    const detectedTitleGroup = detectThinkingLevelGroupInText(titleNorm);
    if (targetGroup >= 0 && detectedTitleGroup >= 0) {
      return detectedTitleGroup === targetGroup ? 85 : 0;
    }
    if (titleNorm && hasWordBoundaryMatch(titleNorm, targetNorm)) {
      return 80;
    }

    const detectedFullGroup = detectThinkingLevelGroupInText(fullNorm);
    if (targetGroup >= 0 && detectedFullGroup >= 0) {
      return detectedFullGroup === targetGroup ? 70 : 0;
    }
    if (fullNorm && hasWordBoundaryMatch(fullNorm, targetNorm)) {
      return 65;
    }
    return 0;
  }

  function isThinkingLevelMatch(currentText, targetLevel) {
    return scoreThinkingLevelMatch(currentText, currentText, targetLevel) >= 65;
  }

  function canonicalizeThinkingLevel(raw) {
    const norm = normalizeModelName(raw);
    if (!norm) return '';
    const grp = getThinkingLevelGroupIndex(norm);
    if (grp >= 0 && THINKING_LEVEL_PRESETS[grp]) {
      return THINKING_LEVEL_PRESETS[grp];
    }
    return '';
  }

  function isThinkingLevelOnlyLabel(raw) {
    const norm = normalizeModelName(raw);
    if (!norm) return false;
    return getThinkingLevelGroupIndex(norm) >= 0;
  }

  function isNonModelDescriptionText(raw) {
    const norm = normalizeModelName(raw);
    if (!norm) return true;
    if (REMOVED_PHANTOM_MODELS.has(norm)) return true;
    if (isThinkingLevelOnlyLabel(norm)) return true;
    const bare = stripGeminiBrandPrefix(norm);
    if (getModelAliasGroupIndex(bare) >= 0) return false;
    if (/\b(?:2\.0|2\.5|3(?:\.[01])?|4)\s*(?:pro|flash|ultra|hydrogen|neon|argon|carbon)\b/i.test(bare)) {
      return false;
    }
    return Boolean(containsKeyword(norm, MODEL_NON_MODEL_DESCRIPTION_KEYWORDS));
  }

  function canonicalizeModelName(raw) {
    const clean = sanitizeModelName(raw, '');
    if (!clean) return '';
    const norm = normalizeModelName(clean);
    if (!norm || isNonModelDescriptionText(norm)) return '';
    const bare = stripGeminiBrandPrefix(norm);
    // Canonicalize Gemini 4 element models even when option text appends subtitle/thinking level
    const g4Map = [
      { preset: '4 Hydrogen', aliases: ['4 hydrogen', 'hydrogen'] },
      { preset: '4 Neon', aliases: ['4 neon', 'neon'] },
      { preset: '4 Carbon', aliases: ['4 carbon', 'carbon'] },
      { preset: '4 Argon', aliases: ['4 argon', 'argon'] }
    ];
    for (const item of g4Map) {
      for (const alias of item.aliases) {
        if (bare === alias || hasWordBoundaryMatch(bare, alias)) {
          return item.preset;
        }
      }
    }
    if (getModelAliasGroupIndex(bare) === 0) return 'Auto';
    return clean;
  }

  function isRecognizedModelName(raw) {
    const norm = normalizeModelName(raw);
    if (!norm || norm.length > 48) return false;
    if (isNonModelDescriptionText(norm)) return false;
    const bare = stripGeminiBrandPrefix(norm);
    if (!bare) return false;
    if (getModelAliasGroupIndex(bare) >= 0 || getLeadingModelAliasGroupIndex(bare) >= 0) {
      return true;
    }
    if (/\b(?:2\.0|2\.5|3(?:\.[01])?|4)\s*(?:pro|flash|ultra|hydrogen|neon|argon|carbon|thinking|fast)\b/i.test(bare)) {
      return true;
    }
    return false;
  }

  function getSupportedThinkingLevels(modelName) {
    const clean = sanitizeModelName(modelName, '');
    if (!clean) {
      return THINKING_LEVEL_PRESETS.slice();
    }
    const norm = normalizeModelName(clean);
    const bare = stripGeminiBrandPrefix(norm);
    const grp = getModelAliasGroupIndex(bare) >= 0
      ? getModelAliasGroupIndex(bare)
      : getLeadingModelAliasGroupIndex(bare);
    // Group 0: Auto, Group 1: Fast -> no manual thinking level
    if (grp === 0 || grp === 1) {
      return [];
    }
    // Group 4: 4 Hydrogen, Group 5: 4 Neon -> full Low / Medium / High / XHigh
    if (grp === 4 || grp === 5) {
      return ['Low', 'Medium', 'High', 'XHigh'];
    }
    // 4 Carbon, 4 Argon, Pro, Thinking, and other models -> no XHigh (max High)
    return ['Low', 'Medium', 'High'];
  }

  function normalizeThinkingLevelForModel(modelName, level) {
    const raw = sanitizeModelName(level, '');
    if (!raw) return '';
    const supported = getSupportedThinkingLevels(modelName);
    if (supported.length === 0) return '';
    const canonical = canonicalizeThinkingLevel(raw) || raw;
    const exactMatch = supported.find((l) => l.toLowerCase() === canonical.toLowerCase());
    if (exactMatch) return exactMatch;
    if (canonical.toLowerCase() === 'xhigh') {
      return supported.includes('High') ? 'High' : supported[supported.length - 1];
    }
    return '';
  }

  /**
   * Scores how well a candidate model label matches a user's target model name.
   * Returns 0 for non-matches or upsell/promo items, and up to 100 (or 110 with thinking-level match) for exact matches.
   */
  function scoreModelMatch(candidateTitle, candidateFullText, targetModel, targetThinkingLevel) {
    const targetNorm = normalizeModelName(targetModel);
    const titleNorm = normalizeModelName(candidateTitle);
    const fullNorm = normalizeModelName(candidateFullText || candidateTitle);
    if (!targetNorm || (!titleNorm && !fullNorm)) return 0;

    // Never match upsell / marketing CTAs (e.g. "Upgrade to Google AI Pro") unless the user literally typed "upgrade"
    if (
      !containsKeyword(targetNorm, MODEL_UPSELL_KEYWORDS) &&
      containsKeyword(titleNorm || fullNorm, MODEL_UPSELL_KEYWORDS)
    ) {
      return 0;
    }

    const targetBare = stripGeminiBrandPrefix(targetNorm);
    const titleBare = stripGeminiBrandPrefix(titleNorm);

    let baseScore = 0;

    // 1. Exact title match
    if (titleNorm && titleNorm === targetNorm) {
      baseScore = 100;
    } else if (titleBare && targetBare && titleBare === targetBare) {
      baseScore = 95;
    } else {
      // 2. Canonical cross-language alias exact match (e.g. Fast <-> 快速 <-> 高速, Thinking <-> 思考 <-> 思考モード)
      const targetGroup = getModelAliasGroupIndex(targetNorm);
      const titleGroup = getModelAliasGroupIndex(titleNorm);
      if (targetGroup >= 0 && titleGroup >= 0) {
        baseScore = targetGroup === titleGroup ? 90 : 0;
      } else {
        // For Gemini 4 element models (groups >= 4), check explicit element alias containment BEFORE tier-prefix guard
        // so compound labels like "Thinking · 4 Neon" or "Pro (4 Carbon)" still match "4 Neon" / "4 Carbon".
        if (targetGroup >= 4 && titleBare) {
          for (const alias of MODEL_ALIAS_GROUPS[targetGroup]) {
            if (hasWordBoundaryMatch(titleBare, alias)) {
              baseScore = startsWithWordBoundary(titleBare, alias) ? 88 : 82;
              break;
            }
          }
        }
        if (!baseScore) {
          // Prevent cross-tier false match (e.g. target "Pro" must NOT match "Thinking with 3 Pro" or "Fast")
          const titleLeadingGroup = getLeadingModelAliasGroupIndex(titleNorm);
          if (targetGroup >= 0 && titleLeadingGroup >= 0 && titleLeadingGroup !== targetGroup) {
            return 0;
          }
          // 3. Alias prefix match (e.g. target "Thinking", title "Thinking with 3 Pro" or "思考 (3 Pro)")
          if (targetGroup >= 0 && titleLeadingGroup === targetGroup) {
            baseScore = 85;
          } else if (titleBare && targetBare && startsWithWordBoundary(titleBare, targetBare)) {
            // 4. Title starts with target with word boundary (e.g. target "2.5 Pro", title "2.5 Pro (experimental)")
            baseScore = 80;
          } else if (titleBare && targetBare && hasWordBoundaryMatch(titleBare, targetBare)) {
            // 5. Title contains target with word boundary (e.g. target "2.5 Pro", title "Gemini 2.5 Pro Preview")
            baseScore = 70;
          } else if ((!titleNorm || isNonModelDescriptionText(titleNorm)) && fullNorm) {
            // 6. Fallback against full text when title is empty OR when Gemini puts a usage description
            //    on line 1 and the real model name on line 2 (e.g. "Deeper analysis" / "4 Neon").
            if (fullNorm === targetNorm) {
              baseScore = 95;
            } else {
              const fullBare = stripGeminiBrandPrefix(fullNorm);
              let conflictingElementModel = false;
              if (targetGroup >= 4) {
                for (let g = 4; g < MODEL_ALIAS_GROUPS.length; g++) {
                  if (g === targetGroup) continue;
                  if (MODEL_ALIAS_GROUPS[g].some((a) => hasWordBoundaryMatch(fullBare, a))) {
                    conflictingElementModel = true;
                    break;
                  }
                }
              }
              if (!conflictingElementModel) {
                if (targetGroup >= 0) {
                  for (const alias of MODEL_ALIAS_GROUPS[targetGroup]) {
                    if (hasWordBoundaryMatch(fullBare, alias)) {
                      baseScore = titleNorm ? 86 : 65;
                      break;
                    }
                  }
                }
                if (!baseScore && targetBare && hasWordBoundaryMatch(fullBare, targetBare)) {
                  baseScore = titleNorm ? 75 : 60;
                }
              }
            }
          }
        }
      }
    }

    if (baseScore < 60) return 0;

    // Optional thinking-level preference boost/penalty when comparing multi-level options in a model picker
    const targetLevelNorm = normalizeModelName(targetThinkingLevel);
    if (targetLevelNorm) {
      const targetLvlGroup = getThinkingLevelGroupIndex(targetLevelNorm);
      const candLvlGroup = detectThinkingLevelGroupInText(fullNorm || titleNorm);
      if (targetLvlGroup >= 0 && candLvlGroup >= 0) {
        if (candLvlGroup === targetLvlGroup) {
          baseScore += 10;
        } else {
          baseScore = Math.max(60, baseScore - 15);
        }
      } else if (hasWordBoundaryMatch(fullNorm || titleNorm, targetLevelNorm)) {
        baseScore += 8;
      }
    }

    return baseScore;
  }

  function isModelNameMatch(currentModel, targetModel) {
    return scoreModelMatch(currentModel, currentModel, targetModel) >= 60;
  }

  const DANGEROUS_OBJECT_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

  function sanitizeKeywordArray(val, fallback) {
    if (!Array.isArray(val)) return Array.isArray(fallback) ? fallback.slice() : [];
    const seen = new Set();
    const out = [];
    for (const item of val) {
      if (typeof item !== 'string') continue;
      const cleaned = item.trim();
      if (!cleaned || DANGEROUS_OBJECT_KEYS.has(cleaned.toLowerCase())) continue;
      const key = cleaned.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        out.push(cleaned);
      }
    }
    return out;
  }

  function parseKeywordInput(text) {
    if (typeof text !== 'string') return [];
    return sanitizeKeywordArray(
      text.split(/[\n,，;；]+/g).map((s) => s.trim()).filter(Boolean),
      []
    );
  }

  function makeScopedKeywordToken(groupId, keyword) {
    const kw = typeof keyword === 'string' ? keyword.trim() : '';
    if (!kw) return '';
    return groupId ? `${groupId}::${kw}` : kw;
  }

  function buildKeywordExclusionSet(list, groupId) {
    const set = new Set();
    if (!Array.isArray(list)) return set;
    const prefix = groupId ? `${String(groupId).toLowerCase()}::` : '';
    for (const entry of list) {
      if (typeof entry !== 'string') continue;
      const norm = normalizeText(entry);
      if (!norm) continue;
      const sepIdx = norm.indexOf('::');
      if (sepIdx >= 0) {
        if (prefix && norm.startsWith(prefix)) {
          const kw = norm.slice(sepIdx + 2).trim();
          if (kw) set.add(kw);
        }
      } else {
        set.add(norm);
      }
    }
    return set;
  }

  function isKeywordExcluded(keyword, list, groupId) {
    const norm = normalizeText(keyword);
    if (!norm) return false;
    return buildKeywordExclusionSet(list, groupId).has(norm);
  }

  function mergeKeywordArrays(baseDefaults, stored, disabledList, deletedList, groupId) {
    const excludedSet = buildKeywordExclusionSet(disabledList, groupId);
    const deletedSet = buildKeywordExclusionSet(deletedList, groupId);
    for (const d of deletedSet) excludedSet.add(d);

    const merged = [];
    if (Array.isArray(baseDefaults)) {
      for (const item of baseDefaults) {
        const norm = normalizeText(item);
        if (norm && excludedSet.has(norm)) continue;
        merged.push(item);
      }
    }
    if (Array.isArray(stored)) {
      for (const item of stored) {
        const norm = normalizeText(item);
        if (norm && excludedSet.has(norm)) continue;
        merged.push(item);
      }
    }
    return sanitizeKeywordArray(merged, []);
  }

  function mergeSettings(raw) {
    const src = raw && typeof raw === 'object' ? raw : {};
    const disabledDefaultKeywords = sanitizeKeywordArray(
      src.disabledDefaultKeywords,
      DEFAULT_SETTINGS.disabledDefaultKeywords
    );
    const deletedDefaultKeywords = sanitizeKeywordArray(
      src.deletedDefaultKeywords,
      DEFAULT_SETTINGS.deletedDefaultKeywords
    );
    const rawPreferredModel =
      typeof src.preferredModel === 'string'
        ? sanitizeModelName(src.preferredModel, '')
        : DEFAULT_SETTINGS.preferredModel;
    const normPref = normalizeModelName(rawPreferredModel);
    const preferredModel =
      rawPreferredModel && (REMOVED_PHANTOM_MODELS.has(normPref) || isNonModelDescriptionText(rawPreferredModel))
        ? ''
        : rawPreferredModel;
    const rawThinkingLevel =
      typeof src.preferredThinkingLevel === 'string'
        ? sanitizeModelName(src.preferredThinkingLevel, '')
        : DEFAULT_SETTINGS.preferredThinkingLevel;
    const preferredThinkingLevel = normalizeThinkingLevelForModel(preferredModel, rawThinkingLevel);
    return {
      settingsVersion:
        typeof src.settingsVersion === 'number' && Number.isFinite(src.settingsVersion)
          ? src.settingsVersion
          : SETTINGS_VERSION,
      language: resolveLanguage(src.language),
      theme: resolveTheme(src.theme),
      enabled: typeof src.enabled === 'boolean' ? src.enabled : DEFAULT_SETTINGS.enabled,
      autoAllow: typeof src.autoAllow === 'boolean' ? src.autoAllow : DEFAULT_SETTINGS.autoAllow,
      preferAlwaysAllow:
        typeof src.preferAlwaysAllow === 'boolean'
          ? src.preferAlwaysAllow
          : DEFAULT_SETTINGS.preferAlwaysAllow,
      fallbackSingleAllow:
        typeof src.fallbackSingleAllow === 'boolean'
          ? src.fallbackSingleAllow
          : DEFAULT_SETTINGS.fallbackSingleAllow,
      autoContinue:
        typeof src.autoContinue === 'boolean' ? src.autoContinue : DEFAULT_SETTINGS.autoContinue,
      backgroundMode:
        typeof src.backgroundMode === 'boolean'
          ? src.backgroundMode
          : DEFAULT_SETTINGS.backgroundMode,
      preventTabDiscard:
        typeof src.preventTabDiscard === 'boolean'
          ? src.preventTabDiscard
          : DEFAULT_SETTINGS.preventTabDiscard,
      silentAudioKeepalive:
        typeof src.silentAudioKeepalive === 'boolean'
          ? src.silentAudioKeepalive
          : DEFAULT_SETTINGS.silentAudioKeepalive,
      onboardingCompleted:
        typeof src.onboardingCompleted === 'boolean'
          ? src.onboardingCompleted
          : DEFAULT_SETTINGS.onboardingCompleted,
      showHud: typeof src.showHud === 'boolean' ? src.showHud : DEFAULT_SETTINGS.showHud,
      hudMinimized:
        typeof src.hudMinimized === 'boolean' ? src.hudMinimized : DEFAULT_SETTINGS.hudMinimized,

      maxContinuesPerTask: clampNumber(
        src.maxContinuesPerTask,
        DEFAULT_SETTINGS.maxContinuesPerTask,
        1,
        100
      ),
      dailyContinueLimit: clampNumber(
        src.dailyContinueLimit,
        DEFAULT_SETTINGS.dailyContinueLimit,
        0,
        10000
      ),
      continueCooldownMs: clampNumber(
        src.continueCooldownMs,
        DEFAULT_SETTINGS.continueCooldownMs,
        1000,
        120000
      ),
      allowCooldownMs: clampNumber(
        src.allowCooldownMs,
        DEFAULT_SETTINGS.allowCooldownMs,
        200,
        30000
      ),
      idleSettleMs: clampNumber(
        src.idleSettleMs,
        DEFAULT_SETTINGS.idleSettleMs,
        400,
        30000
      ),
      stopOnCompletionCues:
        typeof src.stopOnCompletionCues === 'boolean'
          ? src.stopOnCompletionCues
          : DEFAULT_SETTINGS.stopOnCompletionCues,
      stopOnStagnantOutput:
        typeof src.stopOnStagnantOutput === 'boolean'
          ? src.stopOnStagnantOutput
          : DEFAULT_SETTINGS.stopOnStagnantOutput,
      stopOnQuotaOrError:
        typeof src.stopOnQuotaOrError === 'boolean'
          ? src.stopOnQuotaOrError
          : DEFAULT_SETTINGS.stopOnQuotaOrError,

      stallAlertEnabled:
        typeof src.stallAlertEnabled === 'boolean'
          ? src.stallAlertEnabled
          : DEFAULT_SETTINGS.stallAlertEnabled,
      stallAlertMinutes: clampNumber(
        src.stallAlertMinutes,
        DEFAULT_SETTINGS.stallAlertMinutes,
        1,
        60
      ),
      stallAutoRecoverEnabled:
        typeof src.stallAutoRecoverEnabled === 'boolean'
          ? src.stallAutoRecoverEnabled
          : DEFAULT_SETTINGS.stallAutoRecoverEnabled,
      stallAutoRecoverMinutes: clampNumber(
        src.stallAutoRecoverMinutes,
        DEFAULT_SETTINGS.stallAutoRecoverMinutes,
        1,
        60
      ),
      stallAutoRecoverPrompt: sanitizePromptText(
        src.stallAutoRecoverPrompt,
        DEFAULT_SETTINGS.stallAutoRecoverPrompt
      ),
      maxStallRecoveriesPerTask: clampNumber(
        src.maxStallRecoveriesPerTask,
        DEFAULT_SETTINGS.maxStallRecoveriesPerTask,
        1,
        20
      ),
      autoTypeContinueWhenNoChip:
        typeof src.autoTypeContinueWhenNoChip === 'boolean'
          ? src.autoTypeContinueWhenNoChip
          : DEFAULT_SETTINGS.autoTypeContinueWhenNoChip,
      missingChipContinueDelayMs: clampNumber(
        src.missingChipContinueDelayMs,
        DEFAULT_SETTINGS.missingChipContinueDelayMs,
        1000,
        60000
      ),
      missingChipContinuePrompt: sanitizePromptText(
        src.missingChipContinuePrompt,
        DEFAULT_SETTINGS.missingChipContinuePrompt
      ),
      autoErrorRecoverEnabled:
        typeof src.autoErrorRecoverEnabled === 'boolean'
          ? src.autoErrorRecoverEnabled
          : DEFAULT_SETTINGS.autoErrorRecoverEnabled,
      autoBranchOnRepeatedError:
        typeof src.autoBranchOnRepeatedError === 'boolean'
          ? src.autoBranchOnRepeatedError
          : DEFAULT_SETTINGS.autoBranchOnRepeatedError,
      errorBranchThreshold: clampNumber(
        src.errorBranchThreshold,
        DEFAULT_SETTINGS.errorBranchThreshold,
        3,
        50
      ),
      maxErrorBranchesPerTask: clampNumber(
        src.maxErrorBranchesPerTask,
        DEFAULT_SETTINGS.maxErrorBranchesPerTask,
        1,
        5
      ),
      errorRecoverCooldownMs: clampNumber(
        src.errorRecoverCooldownMs,
        DEFAULT_SETTINGS.errorRecoverCooldownMs,
        1000,
        30000
      ),
      humanPacingEnabled:
        typeof src.humanPacingEnabled === 'boolean'
          ? src.humanPacingEnabled
          : DEFAULT_SETTINGS.humanPacingEnabled,

      modelLockEnabled:
        typeof src.modelLockEnabled === 'boolean'
          ? src.modelLockEnabled
          : DEFAULT_SETTINGS.modelLockEnabled,
      preferredModel,
      preferredThinkingLevel,
      disabledDefaultKeywords,
      deletedDefaultKeywords,
      maxModelSwitchRetries: clampNumber(
        src.maxModelSwitchRetries,
        DEFAULT_SETTINGS.maxModelSwitchRetries,
        1,
        10
      ),
      stopOnModelUnavailable:
        typeof src.stopOnModelUnavailable === 'boolean'
          ? src.stopOnModelUnavailable
          : DEFAULT_SETTINGS.stopOnModelUnavailable,

      alwaysAllowKeywords: mergeKeywordArrays(
        DEFAULT_SETTINGS.alwaysAllowKeywords,
        src.alwaysAllowKeywords,
        disabledDefaultKeywords,
        deletedDefaultKeywords,
        'alwaysAllowKeywords'
      ),
      singleAllowKeywords: mergeKeywordArrays(
        DEFAULT_SETTINGS.singleAllowKeywords,
        src.singleAllowKeywords,
        disabledDefaultKeywords,
        deletedDefaultKeywords,
        'singleAllowKeywords'
      ),
      continueKeywords: mergeKeywordArrays(
        DEFAULT_SETTINGS.continueKeywords,
        src.continueKeywords,
        disabledDefaultKeywords,
        deletedDefaultKeywords,
        'continueKeywords'
      ),
      customAlwaysAllowKeywords: sanitizeKeywordArray(
        src.customAlwaysAllowKeywords,
        DEFAULT_SETTINGS.customAlwaysAllowKeywords
      ),
      customContinueKeywords: sanitizeKeywordArray(
        src.customContinueKeywords,
        DEFAULT_SETTINGS.customContinueKeywords
      ),
      customCompletionCueKeywords: sanitizeKeywordArray(
        src.customCompletionCueKeywords,
        DEFAULT_SETTINGS.customCompletionCueKeywords
      ),
      customTruncationCueKeywords: sanitizeKeywordArray(
        src.customTruncationCueKeywords,
        DEFAULT_SETTINGS.customTruncationCueKeywords
      ),
      customQuotaErrorKeywords: sanitizeKeywordArray(
        src.customQuotaErrorKeywords,
        DEFAULT_SETTINGS.customQuotaErrorKeywords
      ),
      denyBlacklistKeywords: mergeKeywordArrays(
        DEFAULT_SETTINGS.denyBlacklistKeywords,
        src.denyBlacklistKeywords,
        disabledDefaultKeywords,
        deletedDefaultKeywords,
        'denyBlacklistKeywords'
      ),
      completionCueKeywords: mergeKeywordArrays(
        DEFAULT_SETTINGS.completionCueKeywords,
        src.completionCueKeywords,
        disabledDefaultKeywords,
        deletedDefaultKeywords,
        'completionCueKeywords'
      ),
      truncationCueKeywords: mergeKeywordArrays(
        DEFAULT_SETTINGS.truncationCueKeywords,
        src.truncationCueKeywords,
        disabledDefaultKeywords,
        deletedDefaultKeywords,
        'truncationCueKeywords'
      ),
      quotaErrorKeywords: mergeKeywordArrays(
        DEFAULT_SETTINGS.quotaErrorKeywords,
        src.quotaErrorKeywords,
        disabledDefaultKeywords,
        deletedDefaultKeywords,
        'quotaErrorKeywords'
      ),
      transientErrorKeywords: mergeKeywordArrays(
        DEFAULT_SETTINGS.transientErrorKeywords,
        src.transientErrorKeywords,
        disabledDefaultKeywords,
        deletedDefaultKeywords,
        'transientErrorKeywords'
      )
    };
  }

  const MOVED_TRANSIENT_QUOTA_KEYWORDS = new Set([
    'something went wrong',
    '出了点问题',
    '出了點問題',
    '問題が発生しました',
    'エラーが発生しました'
  ]);

  /**
   * Migrates persisted chrome.storage settings across schema versions once:
   * - v1 -> v3: Updates defaults to 10 continues per task and 0 (unlimited) daily cap
   * - v2 -> v3: Preserves user limits while removing overly broad '开始'/'開始' defaults and adding new i18n keywords
   * - v5/v6 -> v7: Removes transient error phrases moved out of quotaErrorKeywords so upgrading users get v3.0.0 error auto-recovery
   */
  function migrateStoredSettings(raw) {
    if (!raw || typeof raw !== 'object') {
      return { settings: mergeSettings(null), migrated: false };
    }
    const ver = typeof raw.settingsVersion === 'number' ? raw.settingsVersion : 1;
    if (ver < SETTINGS_VERSION) {
      const cleanedContinue = Array.isArray(raw.continueKeywords)
        ? raw.continueKeywords.filter((k) => k !== '开始' && k !== '開始')
        : raw.continueKeywords;
      const patch = {
        settingsVersion: SETTINGS_VERSION,
        continueKeywords: cleanedContinue
      };
      if (ver < 2) {
        patch.maxContinuesPerTask = DEFAULT_SETTINGS.maxContinuesPerTask;
        patch.dailyContinueLimit = DEFAULT_SETTINGS.dailyContinueLimit;
      }
      if (ver < 5 && (!raw.stallAutoRecoverPrompt || raw.stallAutoRecoverPrompt === '继续')) {
        patch.stallAutoRecoverPrompt = DEFAULT_SETTINGS.stallAutoRecoverPrompt;
      }
      if (ver < 6 && (!raw.preferredModel || !String(raw.preferredModel).trim())) {
        patch.preferredModel = DEFAULT_SETTINGS.preferredModel;
      }
      if (ver < 7 && Array.isArray(raw.quotaErrorKeywords)) {
        patch.quotaErrorKeywords = raw.quotaErrorKeywords.filter(
          (k) => typeof k === 'string' && !MOVED_TRANSIENT_QUOTA_KEYWORDS.has(normalizeText(k))
        );
      }
      if (ver < 8) {
        if (typeof raw.modelLockEnabled !== 'boolean') {
          patch.modelLockEnabled = true;
        }
        if (raw.modelLockEnabled === false && raw.preferredModel === 'Pro') {
          patch.preferredModel = '';
        }
      }
      if (ver < 10) {
        const curModel = typeof patch.preferredModel === 'string'
          ? patch.preferredModel
          : (typeof raw.preferredModel === 'string' ? raw.preferredModel : '');
        const normCur = normalizeModelName(curModel);
        if (normCur && (REMOVED_PHANTOM_MODELS.has(normCur) || isNonModelDescriptionText(curModel))) {
          patch.preferredModel = '';
          patch.preferredThinkingLevel = '';
        } else {
          const canonModel = curModel ? canonicalizeModelName(curModel) : '';
          if (canonModel && canonModel !== curModel) {
            patch.preferredModel = canonModel;
          }
          const finalModel = canonModel || curModel;
          const curLevel = typeof raw.preferredThinkingLevel === 'string' ? raw.preferredThinkingLevel : '';
          patch.preferredThinkingLevel = normalizeThinkingLevelForModel(finalModel, curLevel);
        }
      }
      if (ver < 11 && Array.isArray(patch.continueKeywords)) {
        patch.continueKeywords = patch.continueKeywords.filter((k) => {
          const n = normalizeText(k);
          return n !== 'yes, please' && n !== 'はい、お願いします';
        });
      }
      if (ver < 12) {
        const curModel12 = typeof patch.preferredModel === 'string'
          ? patch.preferredModel
          : (typeof raw.preferredModel === 'string' ? raw.preferredModel : '');
        const normCur12 = normalizeModelName(curModel12);
        if (normCur12 && (REMOVED_PHANTOM_MODELS.has(normCur12) || isNonModelDescriptionText(curModel12))) {
          patch.preferredModel = '';
          patch.preferredThinkingLevel = '';
        }
      }
      const upgraded = mergeSettings(Object.assign({}, raw, patch));
      return { settings: upgraded, migrated: true };
    }
    return { settings: mergeSettings(raw), migrated: false };
  }

  const TURN_TOOL_LIMIT_CONTINUE_CUES = [
    '本轮工具调用次数已达上限',
    '单轮工具调用次数已达上限',
    '工具调用次数已达上限',
    '本轮工具调用已达上限',
    '本轮工具额度已用完',
    '本轮工具调用额度已用完',
    '工具调用额度已用完',
    '本輪工具調用次數已達上限',
    '單輪工具調用次數已達上限',
    '工具調用次數已達上限',
    '本輪工具呼叫次數已達上限',
    '本輪工具額度已用完',
    'tool call limit reached for this turn',
    'tool call limit for this turn',
    'maximum tool calls reached for this turn',
    'tool invocation limit reached for this turn',
    'ツール呼び出し回数の上限に達しました',
    'ツール呼び出し上限に達しました'
  ];

  const TURN_TOOL_LIMIT_CONTINUE_RE =
    /(?:(?:本轮|单轮|此轮|当前轮次?|本回合|本輪|單輪|此輪|當前輪次?)?\s*(?:工具调用|工具呼叫|工具調用|函数调用|函數調用|mcp\s*(?:工具)?调用|mcp\s*(?:工具)?調用)\s*(?:次数|次數|额度|額度|配额|配額)?\s*(?:已达|已達到|达到|達到|超出|超过|超過)\s*(?:上限|限制)|(?:本轮|单轮|此轮|当前轮次?|本回合|本輪|單輪|此輪|當前輪次?)\s*(?:工具|工具调用|工具呼叫|工具調用|mcp\s*(?:工具)?)\s*(?:调用|呼叫|調用)?\s*(?:次数|次數|额度|額度|配额|配額|预算|預算)[^。！？\n]{0,20}(?:用完|耗尽|耗盡|已达上限|已達上限|达到上限|達到上限)|(?:tool\s*(?:call|invocation|use|execution)s?|function\s*calls?|mcp\s*tools?)\s*(?:limit|cap|maximum|budget)\s*(?:reached|exceeded|exhausted|used\s+up)?\s*(?:for\s+(?:this|the\s+current)\s+(?:turn|round|step|message))?|(?:このターン|本ターン|現在のターン)?の?\s*(?:ツール呼び出し|ツール実行|関数呼び出し)\s*(?:回数)?の?\s*上限に達しました)/i;

  function isTurnToolLimitContinuePrompt(rawText) {
    const norm = normalizeText(rawText);
    if (!norm) return null;
    const explicitHit = containsKeyword(norm, TURN_TOOL_LIMIT_CONTINUE_CUES);
    if (explicitHit) return explicitHit;
    if (TURN_TOOL_LIMIT_CONTINUE_RE.test(norm)) {
      return 'turn_tool_limit_continue';
    }
    return null;
  }

  function normalizeText(str) {
    if (typeof str !== 'string') return '';
    return str
      .replace(/[\u200B-\u200D\uFEFF]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  }

  function stripEdgePunctuation(str) {
    return normalizeText(str)
      .replace(/^[\s•·\-–—>»›↪↳↵↩→➔➜▶▸►✓✔✨\[\]()（）「」『』"'`.,!?！？:：]+|[\s•·\-–—>»›↪↳↵↩→➔➜▶▸►✓✔✨\[\]()（）「」『』"'`.,!?！？:：]+$/g, '')
      .trim();
  }

  function isAsciiWord(str) {
    return /^[a-z0-9\s_-]+$/i.test(str);
  }

  function escapeRegex(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  /**
   * Checks if normalized text contains a keyword with proper word-boundary protection for ASCII.
   */
  function containsKeyword(rawText, keywords) {
    const norm = normalizeText(rawText);
    if (!norm || !Array.isArray(keywords)) return null;
    for (const kw of keywords) {
      if (typeof kw !== 'string' || !kw) continue;
      // Guard against huge strings that could cause ReDoS or Regexp too large
      if (kw.length > 256) {
        const nkw = normalizeText(kw);
        if (nkw && norm.includes(nkw)) return kw;
        continue;
      }
      const nkw = normalizeText(kw);
      if (!nkw) continue;
      if (isAsciiWord(nkw)) {
        try {
          const re = new RegExp(`(?:^|[^a-z0-9_])${escapeRegex(nkw)}(?:$|[^a-z0-9_])`, 'i');
          if (re.test(norm)) return kw;
        } catch (_) {
          if (norm.includes(nkw)) return kw;
        }
      } else if (norm.includes(nkw)) {
        return kw;
      }
    }
    return null;
  }

  /**
   * Strict button label matcher to avoid clicking long prose or unrelated controls.
   * mode:
   *  - 'exact_or_prefix': exact match OR starts with keyword (for short labels <= maxLen)
   *  - 'exact_or_contains': exact match OR word-boundary contains (for user custom keywords <= maxLen)
   */
  function matchButtonLabel(rawText, keywords, options) {
    const opts = options || {};
    const maxLen = typeof opts.maxLen === 'number' ? opts.maxLen : 42;
    const mode = opts.mode || 'exact_or_prefix';
    const stripped = stripEdgePunctuation(rawText);
    if (!stripped || stripped.length > maxLen) return null;
    if (!Array.isArray(keywords) || keywords.length === 0) return null;

    let partialMatch = null;
    for (const kw of keywords) {
      if (typeof kw !== 'string' || !kw) continue;
      // Keywords longer than maxLen can never match a stripped button label <= maxLen
      if (kw.length > maxLen) continue;
      const nkw = stripEdgePunctuation(kw);
      if (!nkw || nkw.length > maxLen) continue;

      if (stripped === nkw) {
        return { keyword: kw, exact: true };
      }

      if (!partialMatch) {
        if (mode === 'exact_or_prefix') {
          if (isAsciiWord(nkw)) {
            try {
              const re = new RegExp(`^${escapeRegex(nkw)}(?:$|[^a-z0-9_])`, 'i');
              if (re.test(stripped)) {
                partialMatch = { keyword: kw, exact: false };
              }
            } catch (_) {
              if (stripped.startsWith(nkw)) {
                partialMatch = { keyword: kw, exact: false };
              }
            }
          } else if (stripped.startsWith(nkw)) {
            partialMatch = { keyword: kw, exact: false };
          }
        } else if (mode === 'exact_or_contains') {
          if (isAsciiWord(nkw)) {
            try {
              const re = new RegExp(`(?:^|[^a-z0-9_])${escapeRegex(nkw)}(?:$|[^a-z0-9_])`, 'i');
              if (re.test(stripped)) {
                partialMatch = { keyword: kw, exact: false };
              }
            } catch (_) {
              if (stripped.includes(nkw)) {
                partialMatch = { keyword: kw, exact: false };
              }
            }
          } else if (stripped.includes(nkw)) {
            partialMatch = { keyword: kw, exact: false };
          }
        }
      }
    }
    return partialMatch;
  }

  function createEmptyStats(dateKey) {
    return {
      date: dateKey || getTodayKey(),
      allowCount: 0,
      continueCount: 0
    };
  }

  function normalizeStats(raw, dateKey) {
    const today = dateKey || getTodayKey();
    if (!raw || typeof raw !== 'object' || raw.date !== today) {
      return createEmptyStats(today);
    }
    return {
      date: today,
      allowCount: clampNumber(raw.allowCount, 0, 0, 100000),
      continueCount: clampNumber(raw.continueCount, 0, 0, 100000)
    };
  }

  const NON_CHAT_SEGMENT_RE = /^(?:gems|extensions|saved-info|plugins|updates|sharing|settings|faq|advanced|pricing|about)$/i;

  function extractConversationKey(url) {
    if (typeof url !== 'string' || !url.trim()) return null;
    let pathname = '';
    try {
      const parsed = new URL(url, 'https://gemini.google.com');
      pathname = parsed.pathname || '';
    } catch (_) {
      const m = url.match(/^https?:\/\/[^/]+([^?#]*)/i);
      pathname = m ? m[1] : url;
    }
    const stripped = pathname.replace(/^\/u\/\d+(?=\/|$)/i, '').replace(/\/+$/, '');
    if (!stripped || stripped === '/app') return 'landing';

    const parts = stripped.split('/').filter(Boolean);
    if (parts.length === 0) return 'landing';
    if (NON_CHAT_SEGMENT_RE.test(parts[0])) return null;

    if (parts[0].toLowerCase() === 'app' && parts[1]) {
      const id = parts[1].trim();
      if (!id || DANGEROUS_OBJECT_KEYS.has(id.toLowerCase())) return null;
      return `chat:${id.slice(0, 128)}`;
    }
    if (parts[0].toLowerCase() === 'gem' && parts[1]) {
      const gemId = parts[1].trim();
      if (!gemId || DANGEROUS_OBJECT_KEYS.has(gemId.toLowerCase())) return null;
      if (parts[2]) {
        const chatId = parts[2].trim();
        if (!chatId || DANGEROUS_OBJECT_KEYS.has(chatId.toLowerCase())) return null;
        return `gem:${gemId.slice(0, 64)}:${chatId.slice(0, 128)}`;
      }
      return `gem:${gemId.slice(0, 64)}`;
    }
    const fallbackKey = parts.join(':').slice(0, 128);
    if (!fallbackKey || DANGEROUS_OBJECT_KEYS.has(fallbackKey.toLowerCase())) return null;
    return `page:${fallbackKey}`;
  }

  function sanitizeChatOverride(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
    const out = {};
    for (const key of CHAT_OVERRIDE_KEYS) {
      if (Object.prototype.hasOwnProperty.call(raw, key) && typeof raw[key] === 'boolean') {
        out[key] = raw[key];
      }
    }
    if (Object.prototype.hasOwnProperty.call(raw, 'preferredModel') && typeof raw.preferredModel === 'string') {
      const cleanModel = sanitizeModelName(raw.preferredModel, '');
      if (cleanModel) out.preferredModel = cleanModel;
    }
    if (
      Object.prototype.hasOwnProperty.call(raw, 'preferredThinkingLevel') &&
      typeof raw.preferredThinkingLevel === 'string'
    ) {
      const cleanLevel = sanitizeModelName(raw.preferredThinkingLevel, '');
      out.preferredThinkingLevel = cleanLevel;
    }
    if (raw.emergencyStopped === true) {
      out.emergencyStopped = true;
    }
    if (typeof raw.updatedAt === 'number' && Number.isFinite(raw.updatedAt) && raw.updatedAt > 0) {
      out.updatedAt = Math.round(raw.updatedAt);
    }
    return out;
  }

  function hasChatOverrideChanges(override) {
    if (!override || typeof override !== 'object') return false;
    if (override.emergencyStopped === true) return true;
    for (const key of CHAT_OVERRIDE_KEYS) {
      if (typeof override[key] === 'boolean') return true;
    }
    for (const key of CHAT_STRING_OVERRIDE_KEYS) {
      if (typeof override[key] === 'string') return true;
    }
    return false;
  }

  function sanitizeChatOverridesMap(raw, maxEntries) {
    const cap = typeof maxEntries === 'number' && maxEntries > 0 ? Math.round(maxEntries) : MAX_CHAT_OVERRIDES;
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
    const entries = [];
    for (const key of Object.keys(raw)) {
      if (!key || key.length > 160 || DANGEROUS_OBJECT_KEYS.has(key.toLowerCase())) continue;
      const cleaned = sanitizeChatOverride(raw[key]);
      if (!hasChatOverrideChanges(cleaned)) continue;
      entries.push([key, cleaned]);
    }
    if (entries.length > cap) {
      entries.sort((a, b) => (b[1].updatedAt || 0) - (a[1].updatedAt || 0));
      entries.length = cap;
    }
    const out = {};
    for (const [key, val] of entries) {
      out[key] = val;
    }
    return out;
  }

  function resolveEffectiveSettings(globalSettings, chatOverride) {
    const base = mergeSettings(globalSettings);
    if (!chatOverride || typeof chatOverride !== 'object') return base;
    const effective = Object.assign({}, base);
    for (const key of CHAT_OVERRIDE_KEYS) {
      if (typeof chatOverride[key] === 'boolean') {
        effective[key] = chatOverride[key];
      }
    }
    if (typeof chatOverride.preferredModel === 'string') {
      const cleanModel = sanitizeModelName(chatOverride.preferredModel, '');
      if (cleanModel) {
        effective.preferredModel = cleanModel;
      }
    }
    if (typeof chatOverride.preferredThinkingLevel === 'string') {
      effective.preferredThinkingLevel = normalizeThinkingLevelForModel(
        effective.preferredModel,
        chatOverride.preferredThinkingLevel
      );
    } else if (typeof chatOverride.preferredModel === 'string') {
      effective.preferredThinkingLevel = normalizeThinkingLevelForModel(
        effective.preferredModel,
        effective.preferredThinkingLevel
      );
    }
    return effective;
  }

  function formatConversationLabel(chatKey, lang) {
    if (!chatKey || chatKey === 'landing') {
      return t(lang, 'chatLabelNew');
    }
    if (chatKey.startsWith('chat:')) {
      const id = chatKey.slice(5);
      return t(lang, 'chatLabelId', { id: id.length > 8 ? id.slice(0, 8) : id });
    }
    if (chatKey.startsWith('gem:')) {
      const rest = chatKey.slice(4);
      const id = rest.length > 10 ? rest.slice(0, 10) : rest;
      return t(lang, 'chatLabelGem', { id });
    }
    const shortKey = chatKey.length > 12 ? chatKey.slice(0, 12) : chatKey;
    return t(lang, 'chatLabelId', { id: shortKey });
  }

  const api = {
    STORAGE_KEY,
    STATS_KEY,
    CHAT_OVERRIDES_KEY,
    GITHUB_REPO_URL,
    ANTI_BOT_KEYWORDS,
    CHAT_OVERRIDE_KEYS,
    CHAT_STRING_OVERRIDE_KEYS,
    MAX_CHAT_OVERRIDES,
    MODEL_PRESETS,
    THINKING_LEVEL_PRESETS,
    THINKING_LEVEL_ALIAS_GROUPS,
    MODEL_ALIAS_GROUPS,
    MODEL_NON_MODEL_DESCRIPTION_KEYWORDS,
    KEYWORD_GROUPS,
    SETTINGS_VERSION,
    SUPPORTED_LANGUAGES,
    SUPPORTED_THEMES,
    DEFAULT_SETTINGS,
    UI_I18N,
    resolveLanguage,
    resolveTheme,
    t,
    formatWaitDuration,
    getTodayKey,
    mergeSettings,
    migrateStoredSettings,
    parseKeywordInput,
    makeScopedKeywordToken,
    buildKeywordExclusionSet,
    isKeywordExcluded,
    sanitizeModelName,
    normalizeModelName,
    scoreThinkingLevelMatch,
    isThinkingLevelMatch,
    canonicalizeThinkingLevel,
    isThinkingLevelOnlyLabel,
    isNonModelDescriptionText,
    canonicalizeModelName,
    isRecognizedModelName,
    getSupportedThinkingLevels,
    normalizeThinkingLevelForModel,
    scoreModelMatch,
    isModelNameMatch,
    normalizeText,
    stripEdgePunctuation,
    containsKeyword,
    TURN_TOOL_LIMIT_CONTINUE_CUES,
    isTurnToolLimitContinuePrompt,
    matchButtonLabel,
    createEmptyStats,
    normalizeStats,
    extractConversationKey,
    sanitizeChatOverride,
    hasChatOverrideChanges,
    sanitizeChatOverridesMap,
    resolveEffectiveSettings,
    formatConversationLabel
  };

  root.GMAH_DEFAULTS = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
