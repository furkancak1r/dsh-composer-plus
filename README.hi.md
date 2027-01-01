# dsh-composer-plus — DeepSeek Harness के लिए Composer Plus

<div align="center">

[![npm](https://img.shields.io/npm/v/dsh-composer-plus)](https://www.npmjs.com/package/dsh-composer-plus)
[![test](https://github.com/furkancak1r/dsh-composer-plus/actions/workflows/test.yml/badge.svg)](https://github.com/furkancak1r/dsh-composer-plus/actions/workflows/test.yml)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

[English](README.md) · [中文](README.zh.md) · [Türkçe](README.tr.md) · [Español](README.es.md) · [Português (Brasil)](README.pt-BR.md) · [Français](README.fr.md) · [Deutsch](README.de.md) · [Русский](README.ru.md) · [日本語](README.ja.md) · [한국어](README.ko.md) · [Bahasa Indonesia](README.id.md) · [Tiếng Việt](README.vi.md) · **हिन्दी**

यह एक अनुवाद है। संदर्भ संस्करण अंग्रेज़ी [README.md](README.md) है।

[DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) (dsh) के डेस्कटॉप ऐप और वेब UI के लिए Codex जैसी सुविधाएं, जो रोज़ का काम आसान बनाती हैं: बदलाव पैनल, स्वाइप कार्ड वाले सुविधाओं के आइडिया, साइडबार खोज जो संदेशों का टेक्स्ट भी खोजती है, फ़ाइलें वापस लाने वाला टर्न रोलबैक, चैट को ट्रैश में भेजकर हटाना, कंपोज़र के नीचे प्रोजेक्ट का नाम, साइडबार में प्रोजेक्ट की स्थिति, इनपुट इतिहास, प्लान मोड का शॉर्टकट, एक क्लिक में जारी रखना, रीस्टार्ट के बाद चल रही चैट को जारी रखना, कतार में खींचकर छोड़ना, सेशन डीपलिंक, चैट को Markdown के रूप में एक्सपोर्ट करना, हर चैट के लिए अलग ऑटो रिव्यू अनुमतियां, बैकग्राउंड सूचनाएं, Damon असिस्टेंट चैट, चैट के लिए टास्क बोर्ड, प्रोजेक्ट मेमोरी, Tether ऐप से iPhone पर पहुंच और अपने-आप अपडेट।

**एक लाइन में:** यह DeepSeek Harness का एक ही प्लगइन है (npm `dsh-composer-plus`, सेटिंग → प्लगइन में **Composer Plus** नाम से दिखता है)। यह जोड़ता है: git बदलाव पैनल, Tinder जैसे सुविधाओं के आइडिया वाले कार्ड, साइडबार खोज जो संदेशों के शब्द भी ढूंढती है, ↶ टर्न रोलबैक (सिर्फ़ चैट, या चैट और फ़ाइलें), चैट हटाएं, कंपोज़र के नीचे प्रोजेक्ट का नाम, ↑/↓ इनपुट इतिहास, Shift+Tab से `/plan` चालू/बंद, एक क्लिक में ▶ जारी रखें, रीस्टार्ट के बाद जारी रखें, खींचकर छोड़ने से कतार का क्रम बदलना, सेशन लिंक कॉपी करें, Markdown के रूप में एक्सपोर्ट करें, ऑटो रिव्यू में “इस चैट के लिए अनुमति दें”, बैकग्राउंड सूचनाएं, Damon असिस्टेंट चैट, चैट के लिए टास्क बोर्ड, प्रोजेक्ट मेमोरी, iPhone से पहुंच (मोबाइल कनेक्ट, Tether ऐप), इंटरफ़ेस की 11 अतिरिक्त भाषाएं और अपने-आप अपडेट।

<p align="center"><img src="docs/images/hero.webp" width="820" alt="Composer Plus के साथ DeepSeek Harness: चल रहे प्रोजेक्ट के लिए साइडबार में स्पिनर दिखता है और बदलाव पैनल git डिफ़ दिखाता है"></p>
<p align="center"><img src="docs/images/damon.webp" width="820" alt="डेमो डेटा के साथ Damon चैट और स्थिति पैनल"></p>

</div>

<!-- BEGIN GENERATED CONTENTS: the links follow the headings of this file; run npm run build:readme -->

## विषय-सूची

- [इंस्टॉल करें](#इंस्टॉल-करें)
- [सुविधाएं](#सुविधाएं)
- [सेटिंग](#सेटिंग)
- [कीबोर्ड शॉर्टकट](#कीबोर्ड-शॉर्टकट)
- [संगतता](#संगतता)
- [गोपनीयता और सुरक्षा](#गोपनीयता-और-सुरक्षा)
- [समस्या निवारण](#समस्या-निवारण)
- [सीमाएं](#सीमाएं)
- [अक्सर पूछे जाने वाले सवाल](#अक्सर-पूछे-जाने-वाले-सवाल)
- [डेवलपमेंट](#डेवलपमेंट)
- [License](#license)

<!-- END GENERATED CONTENTS -->

यह एक अनौपचारिक कम्युनिटी प्लगइन है। अपडेट जांचने के लिए यह नेटवर्क कॉल करता है (GitHub रिलीज़ और npm रजिस्ट्री)। शुरू होते समय ये कॉल रोकने के लिए **अपने-आप अपडेट** बंद करें। **तुर्की स्किल पैक** (डिफ़ॉल्ट रूप से चालू) केवल तब, जब **ऐप्लिकेशन की भाषा** Türkçe हो, GitHub से turkish-anti-ai-skill डाउनलोड करता है और दिन में एक बार नया संस्करण जाँचता है; ये कॉल रोकने के लिए इसे **सेटिंग → Composer Plus** में बंद करें। **सुविधाओं के आइडिया** आपकी चैट के अपने मॉडल को सिर्फ़ तब कॉल करता है, जब आप **सुविधाएं सुझाएं** पर क्लिक करते हैं। **अगले संदेश का अनुमान** (डिफ़ॉल्ट रूप से चालू) हर पूरे हुए टर्न के बाद सेटिंग में चुने गए मॉडल (जब तक आप कोई दूसरा न चुनें, dsh का डिफ़ॉल्ट मॉडल) को बिना क्लिक के एक बार कॉल करता है। ये कॉल रोकने के लिए इसे **सेटिंग → Composer Plus** में बंद करें। **टाइप करते समय पूरा करें** (डिफ़ॉल्ट रूप से बंद) आपके इसे चालू करने के बाद, टाइप करते समय हर ठहराव पर इसके लिए चुने गए मॉडल (डिफ़ॉल्ट रूप से अनुमान वाला मॉडल) को कॉल करता है। **प्रॉम्प्ट बेहतर करें** किसी मॉडल को सिर्फ़ तब कॉल करता है, जब आप उसकी जादुई छड़ी पर क्लिक करते हैं। **टास्क बोर्ड** बोर्ड पर शुरू किए गए हर टास्क के टैग के लिए नई चैट के मॉडल को एक बार कॉल करता है। **AI सारांश** सेटिंग के साथ (डिफ़ॉल्ट **तेज़ (AI के बिना)** है), जब आप बोर्ड पर या Tether में किसी चल रहे टास्क की प्रगति देखते हैं, तब यह छोटे प्रगति नोट के लिए उस चैट के मॉडल को भी कॉल करता है। **लक्ष्य जांच** (डिफ़ॉल्ट रूप से चालू) जब भी एजेंट किसी अपने-आप चलने वाले राउंड में `/goal` को पूरा मार्क करता है, तब एक मॉडल को एक बार कॉल करती है। ये सुविधाएं डिफ़ॉल्ट रूप से चालू हैं और बिना क्लिक के मॉडल को कॉल करती हैं: **असिस्टेंट से चैट की खबरें** (खबरों के हर समूह के लिए असिस्टेंट चैट का एक टर्न), **मेमोरी के अपने आप आने वाले सुझाव** (पूरे हुए टर्न के बाद ज़्यादा से ज़्यादा एक कॉल), **कतार की स्वचालित समीक्षा** (एक बार में Damon की कतार के ज़्यादा से ज़्यादा 8 टास्क शुरू करती है), **लक्ष्य जारी रखें** (dsh किसी सक्रिय `/goal` का अगला राउंड शुरू करता है) और **रीस्टार्ट के बाद जारी रखें** (dsh बंद होने से बीच में रुकी चैट)। **AIProxy रुकावट के बाद जारी रखें** (डिफ़ॉल्ट रूप से चालू) भी AIProxy रुकावट से बीच में रुकी चैट को जारी रखता है, हर चैट में एक घंटे में ज़्यादा से ज़्यादा दो बार। जब ऐप्लिकेशन की भाषा अंग्रेज़ी न हो, तब **असिस्टेंट का स्थिति पैनल** (डिफ़ॉल्ट रूप से चालू) सबएजेंट के टास्क की नई परिणाम पंक्तियों का अनुवाद करने के लिए dsh के डिफ़ॉल्ट मॉडल को कॉल करता है। **नियोजित चरण** (डिफ़ॉल्ट रूप से चालू) चैट के अनुरोधों में लगभग 500 टोकन जोड़ता है। आप हर एक को **सेटिंग → Composer Plus** में बंद कर सकते हैं। **मोबाइल कनेक्ट** (डिफ़ॉल्ट रूप से बंद) आपके लोकल नेटवर्क या tailnet से iPhone के कनेक्शन सिर्फ़ तब स्वीकार करता है, जब आप इसे चालू करते हैं।

## इंस्टॉल करें

**डेस्कटॉप ऐप:** सेटिंग → प्लगइन → **प्लगइन जोड़ें** → `dsh-composer-plus` डालें → **अभी चालू करें**।
npm नाम की जगह आप `https://github.com/furkancak1r/dsh-composer-plus` भी पेस्ट कर सकते हैं।

**वेब / CLI प्रोफ़ाइल:**

```sh
dsh plugin --profile web add dsh-composer-plus
```

फिर dsh रीस्टार्ट करें। (CLI डेस्कटॉप प्रोफ़ाइल में इंस्टॉल नहीं कर सकता; उस प्रोफ़ाइल को ऐप खुद संभालता है।)

> dsh का pnpm 24 घंटे से नए वर्शन छोड़ देता है। रिलीज़ के तुरंत बाद वर्शन भी लिखें: `dsh-composer-plus@1.59.0`।

## सुविधाएं

<!-- BEGIN GENERATED FEATURES: edit docs/features.json, then run npm run build:readme -->

- <a id="feature-changespanel"></a>[बदलाव पैनल](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-changespanel)
- <a id="feature-featureideas"></a>[सुविधाओं के आइडिया](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-featureideas)
- <a id="feature-contentsearch"></a>[कंटेंट में खोज](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-contentsearch)
- <a id="feature-turnrollback"></a>[टर्न रोलबैक](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-turnrollback)
- <a id="feature-deletechat"></a>[चैट हटाएं](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-deletechat)
- <a id="feature-projectname"></a>[कंपोज़र में प्रोजेक्ट का नाम](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-projectname)
- <a id="feature-inputhistory"></a>[इनपुट इतिहास](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-inputhistory)
- <a id="feature-plantoggle"></a>[Shift+Tab प्लान मोड](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-plantoggle)
- <a id="feature-keepfocus"></a>[कंपोज़र में फ़ोकस बनाए रखें](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-keepfocus)
- <a id="feature-longpaste"></a>[लंबा पेस्ट फ़ाइल के रूप में](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-longpaste)
- <a id="feature-questionfit"></a>[प्रश्न कार्ड को विंडो में फ़िट करें](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-questionfit)
- <a id="feature-headerfit"></a>[चैट हेडर को विंडो में फ़िट करें](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-headerfit)
- <a id="feature-windowsize"></a>[विंडो का आकार याद रखें](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-windowsize)
- <a id="feature-codextheme"></a>[Codex डार्क थीम](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-codextheme)
- <a id="feature-lightspinners"></a>[हल्के चालू-आइकन](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-lightspinners)
- <a id="feature-uimotion"></a>[इंटरफ़ेस एनिमेशन](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-uimotion)
- <a id="feature-subagentrunning"></a>[चैट हेडर में चल रहे सबएजेंट](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-subagentrunning)
- <a id="feature-continuebutton"></a>[एक क्लिक में जारी रखें](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-continuebutton)
- <a id="feature-resumeafterrestart"></a>[रीस्टार्ट के बाद जारी रखें](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-resumeafterrestart)
- <a id="feature-outageresume"></a>[AIProxy रुकावट के बाद जारी रखें](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-outageresume)
- <a id="feature-queuereorder"></a>[कतार में खींचकर छोड़ें](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-queuereorder)
- <a id="feature-queueedit"></a>[कतार वाले संदेश को उसी जगह एडिट करें](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-queueedit)
- <a id="feature-stopsendfirst"></a>[रोकने के बाद भेजा संदेश पहले चलाएँ](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-stopsendfirst)
- <a id="feature-copydeeplink"></a>[सेशन लिंक कॉपी करें](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-copydeeplink)
- <a id="feature-copymessagelink"></a>[संदेश लिंक कॉपी करें](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-copymessagelink)
- <a id="feature-exportmarkdown"></a>[चैट को Markdown के रूप में एक्सपोर्ट करें](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-exportmarkdown)
- <a id="feature-copyprojectpath"></a>[प्रोजेक्ट का पाथ कॉपी करें](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-copyprojectpath)
- <a id="feature-projectpin"></a>[प्रोजेक्ट पिन करना](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-projectpin)
- <a id="feature-projectpicker"></a>[नई चैट में प्रोजेक्ट खोज](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-projectpicker)
- <a id="feature-defaultworkspace"></a>[नया सेशन के लिए डिफ़ॉल्ट वर्कस्पेस](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-defaultworkspace)
- <a id="feature-findinchat"></a>[चैट में खोजें](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-findinchat)
- <a id="feature-worktreechats"></a>[हर चैट की अपनी ब्रांच](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-worktreechats)
- <a id="feature-mergedworktreecleanup"></a>[मर्ज किए गए वर्कट्री साफ़ करें](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-mergedworktreecleanup)
- <a id="feature-branchtree"></a>[वर्कस्पेस ट्री में ब्रांच](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-branchtree)
- <a id="feature-nextprediction"></a>[अगले संदेश का अनुमान](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-nextprediction)
- <a id="feature-typingcompletion"></a>[टाइप करते समय पूरा करें](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-typingcompletion)
- <a id="feature-promptimprove"></a>[प्रॉम्प्ट बेहतर करें](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-promptimprove)
- <a id="feature-goalcheck"></a>[लक्ष्य जांच](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-goalcheck)
- <a id="feature-goalcontinue"></a>[लक्ष्य जारी रखें](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-goalcontinue)
- <a id="feature-handoffchat"></a>[नई चैट में जारी रखें](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-handoffchat)
- <a id="feature-contextbreakdown"></a>[कॉन्टेक्स्ट का ब्योरा](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-contextbreakdown)
- <a id="feature-plannedsteps"></a>[नियोजित चरण](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-plannedsteps)
- <a id="feature-advisor"></a>[सलाहकार मॉडल](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-advisor)
- <a id="feature-turkishskill"></a>[तुर्की स्किल पैक](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-turkishskill)
- <a id="feature-untanglecodebase"></a>[कोडबेस सुलझाएं](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-untanglecodebase)
- <a id="feature-protectedfiles"></a>[सुरक्षित फ़ाइलें](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-protectedfiles)
- <a id="feature-blockedcommands"></a>[ब्लॉक की गई कमांड](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-blockedcommands)
- <a id="feature-taskboard"></a>[टास्क बोर्ड](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-taskboard)
- <a id="feature-pdos"></a>[आज और कार्य](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-pdos)
- <a id="feature-watchers"></a>[निगरानी नियम](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-watchers)
- <a id="feature-durablejobs"></a>[स्थायी जॉब](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-durablejobs)
- <a id="feature-loginrunner"></a>[लॉगिन पर dsh शुरू करें](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-loginrunner)
- <a id="feature-virtualmemory"></a>[Damon वर्चुअल मेमोरी](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-virtualmemory)
- <a id="feature-assistant"></a>[असिस्टेंट](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-assistant)
- <a id="feature-assistantapart"></a>[चैट से अलग असिस्टेंट](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-assistantapart)
- <a id="feature-assistantchatview"></a>[असिस्टेंट में सिर्फ़ संदेश](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-assistantchatview)
- <a id="feature-assistantcallouts"></a>[असिस्टेंट बॉक्स](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-assistantcallouts)
- <a id="feature-assistantfree"></a>[असिस्टेंट हमेशा खाली](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-assistantfree)
- <a id="feature-assistantnotify"></a>[असिस्टेंट से चैट की खबरें](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-assistantnotify)
- <a id="feature-assistanttodos"></a>[असिस्टेंट का स्थिति पैनल](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-assistanttodos)
- <a id="feature-assistantautoqueue"></a>[कतार की स्वचालित समीक्षा](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-assistantautoqueue)
- <a id="feature-assistantreplycards"></a>[सहायक के उत्तर कार्ड](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-assistantreplycards)
- <a id="feature-projectmemory"></a>[प्रोजेक्ट मेमोरी](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-projectmemory)
- <a id="feature-memoryhistory"></a>[मेमोरी वर्शन इतिहास](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-memoryhistory)
- <a id="feature-memoryexport"></a>[मेमोरी को AGENTS.md में एक्सपोर्ट करें](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-memoryexport)
- <a id="feature-memorysource"></a>[मेमोरी नोट का स्रोत लिंक](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-memorysource)
- <a id="feature-memorycopy"></a>[मेमोरी को दूसरे प्रोजेक्ट में कॉपी करें](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-memorycopy)
- <a id="feature-memorystale"></a>[पुराने मेमोरी नोट्स खोजें](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-memorystale)
- <a id="feature-memoryperchat"></a>[इस चैट में मेमोरी का उपयोग न करें](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-memoryperchat)
- <a id="feature-memorysuggest"></a>[मेमोरी के अपने आप आने वाले सुझाव](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-memorysuggest)
- <a id="feature-allowforchat"></a>[इस चैट के लिए अनुमति दें](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-allowforchat)
- <a id="feature-rejectnote"></a>[नोट के साथ अस्वीकार करें](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-rejectnote)
- <a id="feature-secretinput"></a>[सीक्रेट इनपुट](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-secretinput)
- <a id="feature-quotereply"></a>[जवाब में उद्धरण](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-quotereply)
- <a id="feature-previewquote"></a>[फ़ाइल प्रीव्यू से उद्धरण](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-previewquote)
- <a id="feature-sidechat"></a>[साइड चैट](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-sidechat)
- <a id="feature-diffcomments"></a>[डिफ़ नोट](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-diffcomments)
- <a id="feature-projectstatus"></a>[प्रोजेक्ट की स्थिति](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-projectstatus)
- <a id="feature-sessionbranch"></a>[चैट पंक्तियों पर Git ब्रांच](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-sessionbranch)
- <a id="feature-markprojectread"></a>[सभी को पढ़ा हुआ मार्क करें](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-markprojectread)
- <a id="feature-activeprojectsfirst"></a>[सक्रिय प्रोजेक्ट पहले](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-activeprojectsfirst)
- <a id="feature-recentprojects"></a>[हाल के प्रोजेक्ट का फ़िल्टर](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-recentprojects)
- <a id="feature-collapseprojects"></a>[सभी प्रोजेक्ट छोटे करें](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-collapseprojects)
- <a id="feature-statusorder"></a>[स्थिति के अनुसार क्रम](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-statusorder)
- <a id="feature-notifications"></a>[बैकग्राउंड सूचनाएं](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-notifications)
- <a id="feature-idleswitch"></a>[निष्क्रिय होने पर इंतज़ार कर रही चैट खोलें](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-idleswitch)
- <a id="feature-nextwaiting"></a>[अगली इंतज़ार कर रही चैट](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-nextwaiting)
- <a id="feature-optionpicks"></a>[विकल्प बटन](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-optionpicks)
- <a id="feature-approvebutton"></a>[स्वीकृति बटन](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-approvebutton)
- <a id="feature-language"></a>[ऐप्लिकेशन की भाषा](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-language)
- <a id="feature-mobileconnect"></a>[मोबाइल कनेक्ट (iPhone)](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-mobileconnect)
- <a id="feature-remotecomputers"></a>[रिमोट कंप्यूटर](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-remotecomputers)
- <a id="feature-autoupdate"></a>[अपने-आप अपडेट](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-autoupdate)
- <a id="feature-featurefilter"></a>[चालू/बंद फ़िल्टर](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-featurefilter)
- <a id="feature-categoryfilter"></a>[श्रेणी फ़िल्टर](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-categoryfilter)
- <a id="feature-issuereport"></a>[इश्यू रिपोर्ट करें](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-issuereport)
- <a id="feature-backup"></a>[बैकअप](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-backup)
- <a id="feature-autobackup"></a>[अपने-आप बैकअप](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-autobackup)
- <a id="feature-sessiondoctor"></a>[सेशन लॉग जांच](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-sessiondoctor)
- <a id="feature-rescueconsole"></a>[रेस्क्यू कंसोल](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-rescueconsole)
- <a id="feature-agentprofiles"></a>[एजेंट प्रोफ़ाइल](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-agentprofiles)
- <a id="feature-auditlog"></a>[कार्रवाई ऑडिट लॉग](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-auditlog)
- <a id="feature-diagnostics"></a>[निदान](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-diagnostics)
- <a id="feature-turnduration"></a>[उत्तर का समय](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-turnduration)
- <a id="feature-instructioncheck"></a>[निर्देश फ़ाइल जाँच](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-instructioncheck)
- <a id="feature-lostrulewarning"></a>[खोए नियम की चेतावनी](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-lostrulewarning)
- <a id="feature-reviewlock"></a>[समीक्षा लॉक](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md#feature-reviewlock)

<!-- END GENERATED FEATURES -->

बटन, टूलटिप, नोटिस और सूचनाएं dsh की चुनी गई भाषा में दिखते हैं (नीचे ऐप्लिकेशन की भाषा देखें)।

## सेटिंग

हर सुविधा को अलग से चालू या बंद किया जा सकता है: dsh **सेटिंग → Composer Plus**। हर पंक्ति में एक छोटा स्क्रीनशॉट है: बड़ा पूर्वावलोकन देखने के लिए उस पर पॉइंटर ले जाएं, पूरे आकार में खोलने के लिए उस पर क्लिक करें (`Esc` बंद करता है)। ऊपर का **सुविधाएं खोजें** बॉक्स पेज को नाम या विवरण से फ़िल्टर करता है (कोई भी भाषा; बड़े-छोटे अक्षरों और एक्सेंट से फ़र्क नहीं पड़ता); `Esc` उसे खाली करता है। उसके पास **सभी**, **चालू** और **बंद** से सभी सुविधाएं, केवल चालू सुविधाएं या केवल बंद सुविधाएं दिखती हैं (इन्हें छिपाने के लिए **चालू/बंद फ़िल्टर** बंद करें)। उनके बाद का **श्रेणी** मेनू dsh के केवल एक हिस्से की सुविधाएं दिखाता है, जैसे **कंपोज़र और कतार** (इसे छिपाने के लिए **श्रेणी फ़िल्टर** बंद करें)। हर पंक्ति में एक स्विच और छोटा विवरण है। पंक्ति के नाम के बाद का छोटा **?** उस सुविधा की पंक्ति को dsh की इंटरफ़ेस भाषा वाले [सुविधा पेज](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/features/hi.md) में खोलता है। बदलाव बिना रीस्टार्ट के तुरंत लागू होते हैं और उस डिवाइस पर याद रहते हैं। इन 14 सुविधाओं को छोड़कर सब कुछ डिफ़ॉल्ट रूप से चालू है: **मोबाइल कनेक्ट (iPhone)**, **रिमोट कंप्यूटर**, **टाइप करते समय पूरा करें**, **वर्कस्पेस ट्री में ब्रांच**, **अपने-आप बैकअप**, **सलाहकार मॉडल**, **Codex डार्क थीम**, **लंबा पेस्ट फ़ाइल के रूप में**, **लॉगिन पर dsh शुरू करें**, **मर्ज किए गए वर्कट्री साफ़ करें**, **एजेंट प्रोफ़ाइल**, **कार्रवाई ऑडिट लॉग**, **निर्देश फ़ाइल जाँच** और **समीक्षा लॉक**। आपने जो स्विच बंद किया है, वह बंद ही रहता है। जिस सुविधा का काम Host में चलता है, उसका स्विच dsh का Host रखता है, इसलिए वह स्विच हर विंडो पर लागू होता है और रीस्टार्ट के बाद भी बना रहता है। **अगले संदेश का अनुमान** के लिए चुना गया **मॉडल**, **टाइप करते समय पूरा करें** के लिए चुना गया मॉडल (डिफ़ॉल्ट रूप से **अगले संदेश के अनुमान जैसा**), **प्रॉम्प्ट बेहतर करें** के लिए चुना गया मॉडल, **लक्ष्य जांच** के लिए चुना गया मॉडल (दोनों डिफ़ॉल्ट रूप से **चैट के मॉडल जैसा**) और **इस चैट के लिए अनुमति दें** की **समय सीमा** (डिफ़ॉल्ट रूप से 1 घंटा) भी Host रखता है। **कंटेंट में खोज** सिर्फ़ dsh रीस्टार्ट करने के बाद बदलती है (dsh इसे शुरू होते समय पढ़ता है); तब तक उसकी पंक्ति में लिखा रहता है **यह बदलाव लागू करने के लिए dsh रीस्टार्ट करें।**

<p align="center"><img src="docs/images/settings.webp" width="720" alt="सेटिंग → Composer Plus: सुविधाओं की खोज, भाषा चुनने का विकल्प, अपडेट की पंक्ति और हर सुविधा के लिए एक स्विच, होवर करने पर स्क्रीनशॉट का पूर्वावलोकन"></p>

### ऐप्लिकेशन की भाषा

**सेटिंग → Composer Plus → ऐप्लिकेशन की भाषा** खोलें और **सिस्टम की भाषा** या 13 भाषाओं में से कोई एक चुनें:

English · 中文 · Türkçe · Español · Português (Brasil) · Français · Deutsch · Русский · 日本語 · 한국어 · Bahasa Indonesia · Tiếng Việt · हिन्दी

<p align="center"><img src="docs/images/language-tr.webp" width="720" alt="DeepSeek Harness का इंटरफ़ेस Türkçe में बदला गया"></p>

पूरा ऐप तुरंत बदल जाता है। यह चुनाव dsh की अपनी सेव की गई `locale.preference` है (वही जो सामान्य → भाषा में है), इसलिए यह रीस्टार्ट के बाद भी बना रहता है। **सिस्टम की भाषा** यह चुनाव हटा देता है: डेस्कटॉप ऐप OS की भाषा अपनाता है, वेब UI ब्राउज़र की भाषा, और जो भाषा समर्थित नहीं है, उसकी जगह अंग्रेज़ी दिखती है। प्लगइन इंस्टॉल करने से आपकी पहले से चुनी हुई भाषा कभी नहीं बदलती।

हर पैक में 6,845 टेक्स्ट हैं: dsh `0.2.2-rc.5`, `0.2.3-alpha.2` और `0.2.3-alpha.3` का हर UI टेक्स्ट (चैट, साइडबार, सेटिंग, मंज़ूरियां, शेड्यूल, फ़ाइल पूर्वावलोकन, प्लगइन मैनेजर, प्लगइन मार्केट), प्लगइन के अपने कंट्रोल, और लोकप्रिय [dsh-rewind](https://github.com/SiriLee/dsh-rewind) प्लगइन। इनका अनुवाद नहीं होता: आपके संदेश, मॉडल का आउटपुट, कोड, स्लैश कमांड के नाम (`/plan`, `/compact`), प्रोवाइडर के अपने लेबल जैसे `High` रीज़निंग प्रयास, दूसरे प्लगइन के टेक्स्ट, और डेस्कटॉप ऐप के नेटिव मेन्यू/अपडेट डायलॉग (dsh इन्हें सिर्फ़ अंग्रेज़ी/चीनी में देता है)। नए dsh में जोड़े गए टेक्स्ट तब तक अंग्रेज़ी में दिखते हैं, जब तक पैक अपडेट नहीं होते। अगर कोई दूसरा प्लगइन पहले से कोई भाषा देता है, तो वह भाषा उसी प्लगइन की रहती है। dsh 0.2.2 से dsh खुद 日本語, Español, Français, Deutsch और Русский देता है: इन भाषाओं में dsh के अपने टेक्स्ट इस्तेमाल होते हैं, और पैक सिर्फ़ प्लगइन के टेक्स्ट जोड़ता है (Português (Brasil) dsh की Português के साथ एक अलग भाषा बनी रहती है)।

## कीबोर्ड शॉर्टकट

| कुंजी | कहां | काम |
|---|---|---|
| `↑` / `↓` | खाली कंपोज़र | पिछला / अगला भेजा गया संदेश |
| `Shift+Tab` | कंपोज़र | `/plan ` जोड़ें/हटाएं, या प्लान मोड से बाहर निकलें |
| `↑` / `↓` | फ़ोकस किया गया कतार हैंडल | कतार वाला संदेश खिसकाएं |
| `Esc` | खींचते समय | खिसकाना रद्द करें |
| `→` / `←` | सुविधाओं के आइडिया पेज | सबसे ऊपर का कार्ड बनाएं / छोड़ें |
| `↓` | सुविधाओं के आइडिया पेज | सबसे ऊपर का कार्ड प्रोजेक्ट की बाद में सूची में रखें |
| `↑` | सुविधाओं के आइडिया पेज | सबसे ऊपर का कार्ड बिना प्लान के अभी बनाएं |
| `Z` | सुविधाओं के आइडिया पेज | पिछला छोड़ा गया कार्ड वापस लाएं |
| `Enter` | नई चैट का प्रोजेक्ट मेन्यू, खोज बॉक्स | पहला मिलान चुनें |
| `↑` / `↓` | नई चैट का प्रोजेक्ट मेन्यू | दिखाए गए प्रोजेक्ट के बीच जाएं |
| `Esc` | नई चैट का प्रोजेक्ट मेन्यू, खोज बॉक्स | खोज खाली करें (मेन्यू बंद करने के लिए फिर से दबाएं) |
| `Tab` | अनुमान वाला खाली कंपोज़र | अनुमान को कंपोज़र में डालें |
| `Tab` | कर्सर के बाद ग्रे सुझाव | सुझाव को संदेश में जोड़ें |
| `Esc` | अनुमान वाला खाली कंपोज़र | अनुमान छिपाएं |
| `Cmd/Ctrl+Z` | कंपोज़र, **प्रॉम्प्ट बेहतर करें** के बाद | अपना टाइप किया टेक्स्ट वापस लाएं |
| `Esc` | कंपोज़र, जब **प्रॉम्प्ट बेहतर करें** चल रहा हो | सुधार रद्द करें |
| `Enter` / `Esc` | कतार वाले संदेश का एडिटर | एडिट सेव / रद्द करें |
| Mac पर `Cmd+F`, Windows और Linux पर `Ctrl+F` | खुली चैट | **चैट में खोजें** खोलें |
| `Enter` / `Shift+Enter`, `↓` / `↑` | **चैट में खोजें** बॉक्स | अगला / पिछला मिलान |
| `Esc` | **चैट में खोजें** बॉक्स | बॉक्स बंद करें |
| Mac पर `Cmd+Shift+E`, Windows और Linux पर `Ctrl+Shift+E` | dsh में कहीं भी | **अगली इंतज़ार कर रही चैट** खोलें (dsh के कीबोर्ड शॉर्टकट पेज में बदलें) |
| Mac पर `Cmd+Shift+K`, Windows और Linux पर `Ctrl+Shift+K` | dsh में कहीं भी | **टास्क बोर्ड** खोलें (dsh के कीबोर्ड शॉर्टकट पेज में बदलें) |
| `1`–`9` | dsh का प्रश्न कार्ड, उसके जवाब वाले फ़ील्ड में नहीं | वह विकल्प चुनें (**विकल्प बटन**) |

खुला `/` या `@` मेन्यू इन कुंजियों को खुद इस्तेमाल करता है।

## संगतता

dsh `0.2.2-rc.5`, `0.2.3-alpha.2`, `0.2.3-alpha.3`, `0.3.0-rc.2`, `0.3.0-rc.5` और `0.4.0-alpha.1` (वेब) पर टेस्ट किया गया। डेस्कटॉप ऐप इस वर्शन पर टेस्ट नहीं किया गया। CI हर push पर टेस्ट चलाता है। `0.3.0-rc.5` और `0.4.0-alpha.1` पर (2026-12-24) 107 में से 103 ब्राउज़र टेस्ट पास हुए। बाकी 4 `0.3.0-rc.4` पर भी फ़ेल होते हैं।

## गोपनीयता और सुरक्षा

- **जारी रखें:** प्रमाणित लोकल एंडपॉइंट सिर्फ़ आखिरी बीच में रुके टर्न को फिर से शुरू करता है। वह पुराने या दोहराए गए अनुरोध अस्वीकार करता है और मौजूदा मंज़ूरी हुक बनाए रखता है। वह कोई नया यूज़र संदेश नहीं भेजता।
- **रीस्टार्ट के बाद जारी रखें:** डिफ़ॉल्ट रूप से चालू है। इसे **सेटिंग → Composer Plus** में बंद करें। Host वाला हिस्सा सिर्फ़ चैट ID और शुरू होने का समय `$DSH_HOME/storages/dsh-composer-plus/resume.json` में रखता है (सिर्फ़ मालिक की अनुमति), और यह फ़ाइल आपकी मशीन से बाहर नहीं जाती। यह चैट को सिर्फ़ तब जारी रखता है, जब dsh का अपना लॉग बताता है कि उसका पिछला टर्न dsh ने रोका था (आपने नहीं)। जारी रखे गए टर्न पर मंज़ूरियां और ऑटो रिव्यू हमेशा की तरह लागू होते हैं। यह टर्न चैट के मॉडल को कॉल करता है।

- **बदलाव पैनल:** git आपकी मशीन पर, चैट के अपने फ़ोल्डर में, dsh के प्रमाणित `/api` चैनल से सिर्फ़ पढ़ने के मोड में चलता है। यह कभी commit, stage या fetch नहीं करता, और सिर्फ़ वही पाथ दिखाता है, जो git ने खुद सूची में दिए। ट्री ज़्यादा से ज़्यादा 1000 लोकल और रिमोट ब्रांच की सूची दिखाता है, और किसी एक ब्रांच के नवीनतम 300 कमिट दिखाता है: सिर्फ़ पहले पैरेंट की लाइन, इसलिए एक merge कमिट उन कमिट की जगह लेता है जो वह लाया। यह कभी ब्रांच नहीं बदलता (checkout नहीं करता)। **यह चैट** चैट के अपने लॉग से वे फ़ाइलें पढ़ता है, जो उसके फ़ाइल टूल ने लिखीं, और उन्हें एक अस्थायी फ़ोल्डर में चैट के टर्न रोलबैक स्नैपशॉट से मिलाता है; यह फ़ोल्डर तुरंत हटा दिया जाता है। यह आपकी रिपॉज़िटरी या स्नैपशॉट स्टोर में कुछ नहीं लिखता।
- **सुविधाओं के आइडिया:** जब तक आप **सुविधाएं सुझाएं** पर क्लिक नहीं करते, कुछ नहीं चलता। फिर Host वाला हिस्सा सिर्फ़ चैट का अपना फ़ोल्डर पढ़ता है (ब्राउज़र कभी कोई पाथ नहीं भेजता): टॉप-लेवल एंट्री के नाम, README, AGENTS.md और मैनिफ़ेस्ट (`package.json`, `pyproject.toml`, `Cargo.toml`, `go.mod`, …) के पहले 6 kB, README के बाकी हिस्से की रूपरेखा (शीर्षक, टेबल की पंक्तियां, सूची के आइटम; ज़्यादा से ज़्यादा 6 kB), और हाल के कमिट के शीर्षक (`git log --format=%s`, ज़्यादा से ज़्यादा 6 kB), कुल मिलाकर ज़्यादा से ज़्यादा 28 kB। यह `.env*`, कुंजी (key) फ़ाइलें और `node_modules` जैसे फ़ोल्डर छोड़ देता है। यह सिर्फ़ वे सामान्य फ़ाइलें पढ़ता है, जो फ़ोल्डर के अंदर रहती हैं: फ़ोल्डर से बाहर इशारा करने वाला symlink, FIFO या डिवाइस छोड़ दिया जाता है। यह सारांश dsh की अपनी प्रोवाइडर सेटिंग के ज़रिए, एक अनुरोध के रूप में, उस मॉडल को जाता है जिसे चैट इस्तेमाल करती है; यह किसी चैट में नहीं जुड़ता। प्रोजेक्ट में कुछ नहीं लिखा जाता। दाएं स्वाइप किया गया आइडिया प्लान मोड में नई चैट शुरू करता है, इसलिए मंज़ूरियां और प्लान रिव्यू हमेशा की तरह लागू होते हैं। **अभी बनाएं** प्लान मोड के बिना चैट शुरू करता है: मॉडल तुरंत फ़ाइलें बदल सकता है, चैट की सामान्य मंज़ूरियों और ऑटो रिव्यू के साथ। बाद के लिए रखे गए आइडिया (शीर्षक, सारांश, कारण, मेहनत) प्रोजेक्ट के फ़ोल्डर पाथ के साथ dsh होम के अंदर `storages/dsh-composer-plus/later.json` में रखे जाते हैं (सिर्फ़ मालिक की फ़ाइल); प्रोजेक्ट में कुछ नहीं जाता। सुझाए गए आइडिया का इतिहास (शीर्षक, सारांश, कारण, मेहनत, तारीख, शुरू हुआ या नहीं) इसी तरह `storages/dsh-composer-plus/idea-history.json` में रखा जाता है, हर प्रोजेक्ट में ज़्यादा से ज़्यादा 200 (सबसे पुराने पहले हटते हैं); इसके शीर्षक उस प्रोजेक्ट के अगले **सुविधाएं सुझाएं** या **सुझाव लाएं** के साथ मॉडल को जाते हैं। **सुझाव लाएं** पेज वही सारांश उसी तरह भेजता है, सिर्फ़ तब जब आप **सुझाव लाएं** पर क्लिक करते हैं।
- **कंटेंट में खोज:** कोई नया कोड आपकी चैट नहीं खोजता: प्लगइन सिर्फ़ dsh का अपना संदेश इंडेक्स (SQLite FTS5, `dsh-session-query-sqlite`) चालू करता है और उसे एक फ़ाइल देता है: `$DSH_HOME/cache/composer-plus/session-search.db` (फ़ाइल और फ़ोल्डर सिर्फ़ मालिक के)। इस फ़ाइल में आपके यूज़र और असिस्टेंट संदेशों का टेक्स्ट होता है, इसलिए यह उतनी ही निजी है जितने `$DSH_HOME/sessions` में चैट लॉग। कुछ भी आपकी मशीन से बाहर नहीं जाता। यह एक कॉपी है, जिसे dsh फिर से बना सकता है: dsh बंद होने पर आप इसे हटा सकते हैं। स्विच `$DSH_HOME/storages/dsh-composer-plus/content-search.json` में है।
- **टर्न रोलबैक:** आपके हर संदेश से पहले Host चैट के फ़ोल्डर का git स्नैपशॉट अपने अलग स्टोर में लेता है: `$DSH_HOME/cache/composer-plus/rollback/<chat>.git` (सिर्फ़ मालिक का फ़ोल्डर)। इसमें उस फ़ोल्डर की उन फ़ाइलों की कॉपी होती है, जिन्हें git देखता है (ignore की गई फ़ाइलें नहीं), इसलिए यह उतना ही निजी है जितना प्रोजेक्ट। यह आपकी रिपॉज़िटरी के ऑब्जेक्ट पढ़ता है (जो git के पास पहले से है, उसकी कॉपी नहीं बनाता)। यह आपकी रिपॉज़िटरी का index, `HEAD`, ब्रांच, टैग, stash या config कभी नहीं लिखता। git वहां सिर्फ़ एक बदलाव करता है: दोबारा इस्तेमाल की गई ऑब्जेक्ट फ़ाइलों पर नया टाइम स्टैंप (इससे `git gc` उन्हें थोड़ी देर से साफ़ करता है)। फ़ाइलों के साथ रोलबैक सिर्फ़ चैट के फ़ोल्डर के अंदर की सामान्य फ़ाइलें लिखता है; यह symlink, पाइप और फ़ोल्डर के बाहर की हर चीज़ छोड़ देता है। कुछ भी आपकी मशीन से बाहर नहीं जाता। dsh बंद होने पर आप स्टोर हटा सकते हैं (तब नए संदेश आने तक रोलबैक सिर्फ़ चैट के लिए काम करता है)। **चैट हटाएं** चैट का स्टोर भी हटाता है। स्विच `$DSH_HOME/storages/dsh-composer-plus/rollback.json` में है। फ़ाइलों के साथ रोलबैक उससे ठीक पहले की फ़ाइलें भी **फिर से करें** के लिए रखता है (उसी स्टोर में `refs/r/…`); जिन रोलबैक को फिर से किया गया, उनकी सूची `$DSH_HOME/storages/dsh-composer-plus/redone.json` में है (सिर्फ़ मालिक की फ़ाइल)।
- **GitHub इश्यू खोलें** (सुविधाओं के आइडिया → **बाद में** सूची): यह सिर्फ़ तब चलता है, जब आप इस पर क्लिक करते हैं। Host वाला हिस्सा चैट के फ़ोल्डर में आपका अपना GitHub CLI (`gh issue create`) चलाता है, आइडिया के सेव किए गए शीर्षक और सारांश (और वह क्यों ज़रूरी है) के साथ; `gh` अपना लॉगिन और फ़ोल्डर का GitHub रिमोट इस्तेमाल करता है, इसलिए इश्यू आपके खाते से उसी रिपॉज़िटरी में बनता है, और GitHub उसे हर उस व्यक्ति को दिखाता है, जो वह रिपॉज़िटरी देख सकता है। dsh अपने शुरू किए गए कमांड से वे वैरिएबल हटा देता है, जिनका नाम टोकन जैसा हो; अगर आपने `gh` को `GH_TOKEN` या `GITHUB_TOKEN` से टोकन दिया है, तो प्लगइन `gh` को सिर्फ़ ये वैरिएबल देता है। इश्यू का लिंक आइडिया के साथ `later.json` में रखा जाता है।
- **इश्यू रिपोर्ट करें** (सेटिंग → Composer Plus → **इश्यू रिपोर्ट करें…**, या किसी चैट का **…** मेन्यू → **Composer Plus इश्यू रिपोर्ट करें…**): जब तक आप क्लिक नहीं करते, कुछ नहीं चलता। **ड्राफ़्ट लिखें** सिर्फ़ प्रकार और आपका टाइप किया गया टेक्स्ट (चैट नहीं, प्रोजेक्ट नहीं) एक कॉल में dsh के डिफ़ॉल्ट मॉडल को भेजता है। Host वाला हिस्सा Composer Plus, dsh और ऑपरेटिंग सिस्टम के वर्शन वाली एक पंक्ति जोड़ता है और आपके होम फ़ोल्डर के पाथ को `~` से बदल देता है। **इश्यू खोलें** आपके `gh` लॉगिन के साथ आपका अपना GitHub CLI (`gh issue create --repo furkancak1r/dsh-composer-plus`) चलाता है, इसलिए इश्यू सार्वजनिक होता है और उस पर आपका GitHub खाता दिखता है। जो टेक्स्ट कुंजी, टोकन या पासवर्ड जैसा दिखता है, वह अस्वीकार होता है और आपके Mac से बाहर नहीं जाता।
- **इस फ़ाइल को बदलने वाली चैट** (बदलाव, किसी फ़ाइल का "…" मेन्यू): Host वाला हिस्सा उन चैट के लॉग पढ़ता है, जिनका फ़ोल्डर उसी रिपॉज़िटरी में है, जैसे dsh उन्हें रखता है, और हर चैट का शीर्षक, समय और अनुरोध की पहली पंक्ति लौटाता है; यह फ़ाइल को खुद कभी नहीं खोलता।
- **चैट पंक्तियों पर Git ब्रांच:** Host वाला हिस्सा टर्न शुरू और ख़त्म होने पर चैट के फ़ोल्डर में `git branch --show-current` (सिर्फ़ पढ़ने के लिए) चलाता है, और सिर्फ़ चैट ID, ब्रांच का नाम और समय `$DSH_HOME/storages/dsh-composer-plus/session-branches.json` में रखता है (सिर्फ़ मालिक की फ़ाइल, सबसे नई 2000 चैट)। स्विच उसके पास `branches.json` में है।
- **चैट में खोजें** सिर्फ़ पेज में चलता है: यह पेज पर दिख रहा टेक्स्ट पढ़ता है और कुछ नहीं भेजता।
- **चैट को Markdown के रूप में एक्सपोर्ट करें:** Host हिस्सा सिर्फ़ चैट का अपना लॉग पढ़ता है (वही संदेश जो dsh दिखाता है) और उन्हें पेज को देता है; यह प्रोजेक्ट की कोई फ़ाइल नहीं पढ़ता और नेटवर्क पर कुछ नहीं भेजता। Markdown सिर्फ़ आपके क्लिपबोर्ड में या आपकी सेव की गई फ़ाइल में जाता है।
- **चैट हटाएं:** चैट के अपने लॉग फ़ोल्डर (`$DSH_HOME/sessions/<project>/<chat>`) को ट्रैश में ले जाता है। यह प्रोजेक्ट फ़ोल्डर को नहीं छूता।
- **इस चैट के लिए अनुमति दें:** अनुमतियां, उन्हें देने के समय के साथ, `$DSH_HOME/storages/dsh-composer-plus/chat-grants.json` में रखी जाती हैं (सिर्फ़ मालिक की अनुमति)। एक अनुमति एक चैट में एक तय टूल पर, समय सीमा खत्म होने तक (डिफ़ॉल्ट रूप से 1 घंटा), लागू होती है। अगर वह टूल लिख सकता है, तो अनुमति हर तरह के लिखने पर भी लागू होती है। इसे हेडर की चिप से रद्द करें।
- ऑटो रिव्यू फिर भी हर कॉल पर चलता है; रिव्यू विफल होने पर कभी अपने-आप अनुमति नहीं मिलती।
- **मोबाइल कनेक्ट:** जब तक आप इसे चालू नहीं करते, यह बंद रहता है। चालू रहने पर Host वाला हिस्सा Tether गेटवे चलाता है: पोर्ट 19390 पर HTTPS, जो सिर्फ़ आपके Wi-Fi सबनेट और आपके tailnet (100.64.0.0/10) से कनेक्शन स्वीकार करता है, और `127.0.0.1:19391` पर एक पेयरिंग पेज (सिर्फ़ यह Mac)। फ़ोन को QR कोड से मिला एक बार का कोड (5 मिनट) और Mac पर आपका **Approve** चाहिए। फ़ोन गेटवे का सर्टिफ़िकेट पिन करता है। Mac हर फ़ोन के टोकन का सिर्फ़ हैश रखता है (30 दिन, उपयोग होते रहने पर नवीनीकृत)। **Remove** उस फ़ोन के कनेक्शन तुरंत बंद कर देता है। फ़ोन dsh के सिर्फ़ मंज़ूर सूची वाले मेथड कॉल कर सकते हैं (चैट, प्रॉम्प्ट, अटैचमेंट, स्लैश कमांड, मंज़ूरियां, सवाल, मॉडल, एजेंट, लक्ष्य); सेटिंग, क्रेडेंशियल, फ़ाइल ब्राउज़र या टर्मिनल नहीं। "Tailscale only" लोकल नेटवर्क से आने वाला हर कनेक्शन मना कर देता है, पहले से खुले कनेक्शन भी। एक्सेस लॉग सबसे नई 200 कनेक्शन कोशिशें (समय, IP पता, डिवाइस का नाम, अनुमति मिली या मना हुई, और क्यों) `access.json` में रखता है; इसमें कभी कोई टोकन या पेयरिंग कोड नहीं होता। डेटा: `$DSH_HOME/storages/dsh-composer-plus/mobile/` (सिर्फ़ मालिक की फ़ाइलें)। विवरण: [tether/README.md](tether/README.md)।
- **रिमोट कंप्यूटर:** जब तक आप इसे हर Mac पर चालू नहीं करते, यह बंद रहता है। **दूसरे कंप्यूटर को यह Mac खोलने दें** एक दूसरा HTTPS पोर्ट (19392) खोलता है, सिर्फ़ इस Mac के Tailscale पते पर (Wi-Fi पर नहीं, और Bonjour से इसकी घोषणा नहीं होती)। किसी दूसरे Mac को एक बार का पेयरिंग लिंक (5 मिनट), मेल खाने वाला सर्टिफ़िकेट (पिन किया हुआ) और आपका **मंज़ूर करें** चाहिए। यह Mac उसके टोकन का सिर्फ़ हैश रखता है। पेयर किए गए कंप्यूटर को इस Mac पर dsh का पूरा नियंत्रण मिलता है, जैसे आप इसे यहीं इस्तेमाल कर रहे हों: चैट, मॉडल, टूल, फ़ाइलें और टर्मिनल। सेटिंग पैनल में उसे हटाएं, तो उसके कनेक्शन तुरंत बंद हो जाते हैं। जो Mac किसी दूसरे Mac को खोलता है, वह उस कंप्यूटर का टोकन `$DSH_HOME/storages/dsh-composer-plus/computers.json` में रखता है (सिर्फ़ मालिक की फ़ाइल)। आप जो भी कंप्यूटर चुनते हैं, उसके लिए वह `127.0.0.1` पर एक रिले खोलता है। पेज को एक बार का लिंक (60 सेकंड) मिलता है, और रिले सिर्फ़ अपना पेज स्वीकार करता है (अपना पता, कोई दूसरी साइट नहीं)। इस विंडो में दूसरे Mac का पेज इस Mac के कंप्यूटरों के नाम और स्थिति पढ़ सकता है (पता और टोकन नहीं) और इस विंडो को उनके बीच बदल सकता है। वह कोई कंप्यूटर जोड़, उसका नाम बदल या उसे हटा नहीं सकता, और इस Mac की सेटिंग नहीं बदल सकता।
- **अपडेट:** Host वाला हिस्सा `api.github.com` से नवीनतम रिलीज़ और `registry.npmjs.org` से वही वर्शन पूछता है; आपके या आपकी चैट के बारे में कुछ नहीं भेजा जाता। इंस्टॉलेशन dsh के प्लगइन मैनेजर (`pnpm add dsh-composer-plus@<version>`; जब dsh 0.2.1 पहले से इंस्टॉल प्लगइन के लिए इसे मना करता है, तो `pnpm add https://registry.npmjs.org/dsh-composer-plus/-/dsh-composer-plus-<version>.tgz`, और फिर प्रोफ़ाइल उस URL को प्लगइन के स्रोत के रूप में सूचीबद्ध करती है) से होता है, इसलिए dsh की अपनी रजिस्ट्री, स्क्रिप्ट और वर्शन-संगतता जांच लागू होती हैं। प्री-रिलीज़ टैग और पुराने वर्शन कभी इंस्टॉल नहीं होते।
- **तुर्की स्किल पैक:** डिफ़ॉल्ट रूप से चालू है, और केवल तब काम करता है जब ऐप की भाषा Türkçe हो: ब्राउज़र Host वाले हिस्से को dsh की UI भाषा बताता है। फिर Host वाला हिस्सा दिन में अधिक से अधिक एक बार `api.github.com` से `yucezerey/turkish-anti-ai-skill` का नवीनतम commit और उसकी फ़ाइल सूची पूछता है, और बदली हुई Markdown फ़ाइलें `raw.githubusercontent.com` से डाउनलोड करता है। हर अपडेट जाँच की तरह GitHub आपका IP पता देखता है; आपके या आपकी चैट के बारे में कुछ नहीं भेजा जाता। केवल `skills/turkish-anti-ai-skill/` फ़ोल्डर की सामान्य `.md` फ़ाइलें रखी जाती हैं (अधिकतम 20 फ़ाइलें और 1 MB), और हर फ़ाइल GitHub की फ़ाइल सूची में अपने id से मेल खानी चाहिए। कॉपी `$DSH_HOME/cache/composer-plus/turkish-skill/<commit>` में रहती है (केवल मालिक के लिए) और dsh की स्किल सूची में जुड़ती है; पैक की कोई स्क्रिप्ट नहीं चलती। स्विच और आख़िरी बताई गई भाषा `$DSH_HOME/storages/dsh-composer-plus/turkish-skill.json` में रहती है। बंद करने पर स्किल हट जाता है और कॉपी मिट जाती है।
- **उपयोग गिनती:** Host वाला हिस्सा GitHub से इंस्टॉल किए गए वर्शन की रिलीज़ की दो छोटी फ़ाइलें माँगता है (`github.com/furkancak1r/dsh-composer-plus/releases/download/v<version>/<file>`): `active.txt` दिन में एक बार, और `installed.txt` हर dsh होम के लिए सिर्फ़ एक बार। GitHub इन अनुरोधों को हर फ़ाइल के लिए गिनता है, इसलिए लेखक को सिर्फ़ यह दिखता है कि उस दिन हर वर्शन की कितनी कॉपियों ने `active.txt` माँगी, और कुल कितनी कॉपियों ने `installed.txt` माँगी (कॉपियों की संख्या)। अनुरोध में कोई id, कुकी या आपके या आपकी चैट के बारे में कोई डेटा नहीं होता; हर अपडेट जाँच की तरह GitHub आपका IP पता देखता है। आख़िरी `active.txt` अनुरोध का दिन `$DSH_HOME/storages/dsh-composer-plus/active.json` में रखा जाता है, और यह निशान कि `installed.txt` गिनी जा चुकी है, `$DSH_HOME/storages/dsh-composer-plus/installed.json` में रखा जाता है। इस रिपॉज़िटरी का git checkout और नाम बदली गई कॉपी कुछ नहीं भेजते। इसके लिए कोई स्विच नहीं है।
- **अगले संदेश का अनुमान:** डिफ़ॉल्ट रूप से चालू है। ये मॉडल कॉल रोकने के लिए इसे **सेटिंग → Composer Plus** में बंद करें। हर पूरे हुए टर्न के बाद Host वाला हिस्सा चैट में आपके अपने संदेश और एजेंट के टेक्स्ट जवाब (टूल आउटपुट, छिपा संदर्भ और रीज़निंग नहीं), ज़्यादा से ज़्यादा लगभग 6,000 अक्षर (सबसे नया हिस्सा), चुने गए मॉडल (जब तक आप कोई दूसरा न चुनें, dsh का डिफ़ॉल्ट मॉडल) को भेजता है। यह dsh की अपनी प्रोवाइडर सेटिंग के ज़रिए एक अनुरोध के रूप में जाता है। चैट में कुछ सेव नहीं होता: अनुमान चैट के इतिहास में नहीं जुड़ता। स्विच और चुना गया मॉडल `$DSH_HOME/storages/dsh-composer-plus/predict.json` में रहते हैं (सिर्फ़ मालिक की फ़ाइल)।
- **टाइप करते समय पूरा करें:** जब तक आप इसे चालू नहीं करते, यह बंद रहता है। चालू रहने पर, टाइप करते समय हर ठहराव पर Host वाला हिस्सा अब तक टाइप किया गया टेक्स्ट, साथ ही चैट में आपके अपने संदेश और एजेंट के टेक्स्ट जवाब (टूल आउटपुट, छिपा संदर्भ और रीज़निंग नहीं), चैट के ज़्यादा से ज़्यादा लगभग 3,000 अक्षर, **टाइप करते समय पूरा करें** में चुने गए मॉडल (डिफ़ॉल्ट रूप से **अगले संदेश का अनुमान** वाला मॉडल) को भेजता है। नया ठहराव पुराने अनुरोध को रोक देता है। चैट में कुछ सेव नहीं होता। स्विच `$DSH_HOME/storages/dsh-composer-plus/complete.json` में रहता है (सिर्फ़ मालिक की फ़ाइल)।
- **प्रॉम्प्ट बेहतर करें:** जब तक आप जादुई छड़ी पर क्लिक नहीं करते, कुछ नहीं चलता। फिर Host वाला हिस्सा आपका ड्राफ़्ट, चैट में आपके अपने संदेश और एजेंट के टेक्स्ट जवाब (टूल आउटपुट, छिपा संदर्भ, रीज़निंग और रोलबैक किए गए संदेश नहीं; ज़्यादा से ज़्यादा लगभग 6,000 अक्षर, सबसे नया हिस्सा), **सुविधाओं के आइडिया** वाला ही प्रोजेक्ट सारांश (फ़ाइलों के वही नियम: `.env*` या कुंजी फ़ाइलें नहीं, फ़ोल्डर से बाहर जाने वाला symlink नहीं, FIFO नहीं), वे पाथ जिन्हें `git status` बदले हुए के रूप में दिखाता है, और ज़्यादा से ज़्यादा 30 ट्रैक किए गए या ट्रैक न किए गए (ignore न किए गए) पाथ जिनके नामों में आपके ड्राफ़्ट वाले शब्द हैं, **प्रॉम्प्ट बेहतर करें** में चुने गए मॉडल (डिफ़ॉल्ट रूप से चैट का अपना मॉडल) को एक अनुरोध के रूप में भेजता है। उस सारांश के अलावा फ़ाइलों का कोई कंटेंट नहीं भेजा जाता। चैट या प्रोजेक्ट में कुछ नहीं लिखा जाता: जवाब सिर्फ़ कंपोज़र में आपके ड्राफ़्ट की जगह लेता है, और उसे भेजना है या नहीं, यह आप तय करते हैं। चुना गया मॉडल `$DSH_HOME/storages/dsh-composer-plus/improve.json` में रहता है (सिर्फ़ मालिक की फ़ाइल)। जब **प्रोजेक्ट मेमोरी** चालू हो (और इस चैट के लिए बंद न हो), तो उसी अनुरोध में आपके मेमोरी नोट्स (प्रोजेक्ट और ग्लोबल) के लगभग 4,000 अक्षर तक भी जाते हैं: पहले वे नोट्स जिनमें आपके ड्राफ़्ट के शब्द हों, फिर सबसे नए। कुंजी, टोकन या पासवर्ड जैसा दिखने वाला नोट या चैट संदेश नहीं भेजा जाता, और `Gizli` नाम के फ़ोल्डर के अंदर कुछ भी न पढ़ा जाता है, न भेजा जाता है।
- **लक्ष्य जांच:** यह सिर्फ़ तब चलती है, जब एजेंट किसी अपने-आप चलने वाले राउंड में `/goal` को पूरा मार्क करता है (या जब आप **अभी चलाएं** पर क्लिक करते हैं)। Host वाला हिस्सा टेस्ट कमांड को चैट के फ़ोल्डर में, चैट के सैंडबॉक्स मोड में चलाता है (dsh के अपने `bash` टूल की तरह: फ़ाइल एक्सेस की वही नीति; अगर वह सैंडबॉक्स शुरू नहीं हो पाता, तो टेस्ट नहीं चलता और जांच विफल होती है)। कमांड ढूंढने के लिए यह सिर्फ़ `package.json`, `Makefile`, `Cargo.toml`, `go.mod`, `pyproject.toml` और `pytest.ini` पढ़ता है, फ़ोल्डर के अंदर की सामान्य फ़ाइलों के रूप में (फ़ोल्डर से बाहर जाने वाला symlink नहीं, FIFO नहीं)। फिर यह लक्ष्य, लक्ष्य शुरू होने के बाद की चैट (आपके संदेश, एजेंट के जवाब, 1,000 अक्षरों तक काटी गई टूल कॉल और हर टूल नतीजे के आखिरी 2,000 अक्षर; रीज़निंग और रोलबैक किए गए कदम नहीं; ज़्यादा से ज़्यादा लगभग 60,000 अक्षर, सबसे नया हिस्सा), `git status --short`, लक्ष्य शुरू होने के बाद हुए बदलाव (बदली गई फ़ाइलों के नाम और पंक्ति संख्या, और टेस्ट फ़ाइलों में टेस्ट छोड़ने वाली नई पंक्तियां) और टेस्ट आउटपुट का आखिरी हिस्सा **लक्ष्य जांच** में चुने गए मॉडल (डिफ़ॉल्ट रूप से चैट का अपना मॉडल) को बिना टूल वाले एक अनुरोध के रूप में भेजता है। टूल आउटपुट में वह हो सकता है जो एजेंट ने पढ़ा, इसलिए इस अनुरोध में, चैट की तरह ही, आपकी फ़ाइलों के हिस्से हो सकते हैं। चैट या प्रोजेक्ट में कुछ नहीं लिखा जाता। आपकी टेस्ट कमांड, सीमाएं, पिछला नतीजा (उसके आउटपुट के आखिरी हिस्से के साथ), लक्ष्य पूरा करने की पिछली दो नामंज़ूर कोशिशों के खुले हिस्से और चुना गया मॉडल `$DSH_HOME/storages/dsh-composer-plus/goal-check.json` में रहते हैं (सिर्फ़ मालिक की फ़ाइल, सबसे नई 500 चैट)।
- **नई चैट में जारी रखें:** जब तक आप क्लिक नहीं करते, कुछ नहीं चलता। फिर Host हिस्सा चैट (जैसे लक्ष्य जांच उसे पढ़ती है: रीज़निंग और रोलबैक किए गए कदम नहीं) चैट के अपने मॉडल को भेजता है और हैंडऑफ़ नोट दिखाता है; सिर्फ़ **नई चैट शुरू करें** नई चैट बनाता है। प्रोजेक्ट में कुछ नहीं लिखा जाता।
- **कॉन्टेक्स्ट का ब्योरा:** Host पर सिर्फ़ चैट लॉग पढ़ता है; कोई मॉडल कॉल नहीं, कोई प्रोजेक्ट फ़ाइल नहीं।
- **टास्क बोर्ड:** बोर्ड इस विंडो में dsh की अपनी सूचियों से dsh की अपनी चैट दिखाता है; यह अपना कोई चैट डेटा नहीं जोड़ता। **नया टास्क** dsh की अपनी नई चैट खोलता है, और पहला संदेश आप dsh के कंपोज़र में लिखते हैं, इसलिए मंज़ूरी, सैंडबॉक्स और चैट का मॉडल हमेशा की तरह लागू होते हैं। Host वाला हिस्सा उस चैट के पहले संदेश को कार्ड के प्रॉम्प्ट के रूप में रखता है और उसे (उसके पहले 4,000 अक्षर, और कुछ नहीं) उसी चैट के मॉडल को एक और अनुरोध में, बिना टूल के, ज़्यादा से ज़्यादा 3 टैग के लिए भेजता है। हर टास्क का प्रॉम्प्ट, टैग और शुरू होने का समय `$DSH_HOME/storages/dsh-composer-plus/board-chats.json` में रखा जाता है (सिर्फ़ मालिक की फ़ाइल, सबसे नए 2,000), साथ ही उन चैट की ID भी, जिन्हें आपने **×** या **सब हटाएं** से बोर्ड से हटाया है (सबसे नई 5,000); स्विच उसके बगल में `board-switch.json` में रहता है। किसी प्रोजेक्ट फ़ोल्डर में कुछ नहीं लिखा जाता। **जवाब दें** आपका जवाब dsh के अपने इंतज़ार कर रहे अनुरोध को उसी तरह भेजता है, जैसे चैट का अपना कार्ड भेजता है। पुराने वर्शन की पुरानी टास्क सूची (`board.json`) डिस्क पर जैसी थी वैसी ही रहती है और पढ़ी नहीं जाती। **होवर पर प्रगति** इस Mac पर चैट का लॉग पढ़ती है। **तेज़ (AI के बिना)** (डिफ़ॉल्ट) में कुछ नहीं भेजा जाता। **AI सारांश** में, जब तक किसी चल रहे कार्ड का प्रगति बॉक्स दिखता है (या जब तक Tether का बोर्ड खुला है, ज़्यादा से ज़्यादा 8 चल रहे कार्ड के लिए), Host हिस्सा उस चैट का सबसे नया हिस्सा (ज़्यादा से ज़्यादा लगभग 6,000 अक्षर: आपके संदेश, एजेंट के टेक्स्ट जवाब, उसके टूल कॉल और उनके नतीजों का आख़िरी हिस्सा; रीज़निंग और रोलबैक किए गए संदेश नहीं) बिना टूल के एक अनुरोध में चैट के मॉडल को भेजता है। यह दोबारा तभी भेजता है जब चैट आगे बढ़ी हो, और हर चैट के लिए ज़्यादा से ज़्यादा 20 सेकंड में एक बार। नोट सिर्फ़ मेमोरी में रहता है; सेटिंग `$DSH_HOME/storages/dsh-composer-plus/board-progress.json` में रहती है (सिर्फ़ मालिक की फ़ाइल)।
- **असिस्टेंट:** असिस्टेंट चैट `~/Assistant` में एक सामान्य dsh चैट है; किसी भी चैट की तरह इसकी मॉडल कॉल dsh के डिफ़ॉल्ट मॉडल को जाती हैं। इसके टूल इस Mac पर आपकी दूसरी चैट के लॉग पढ़ते हैं (शीर्षक, प्रोजेक्ट, स्थिति, और chat_read से उनके सबसे नए संदेश) और उन्हें उस मॉडल को सिर्फ़ तब देते हैं जब वह कोई टूल कॉल करता है। किसी चैट को संदेश भेजना, चैट शुरू करना, रोकना और आर्काइव करना, हर एक आपकी मंज़ूरी का इंतज़ार करता है। इसके दो अपवाद हैं। **कतार की स्वचालित समीक्षा** (डिफ़ॉल्ट रूप से चालू) कतार के टास्क के लिए Composer Plus के मंज़ूरी कार्ड के बिना चैट शुरू करती है; dsh की अपनी मंज़ूरियां फिर भी लागू रहती हैं, और लाइव डिप्लॉय जैसा दिखने वाला टास्क इस तरह शुरू नहीं होता। जब असिस्टेंट चैट dsh के ऑटो रिव्यू एक्सेस मोड में हो, तब इस कार्ड की जगह ऑटो रिव्यू फ़ैसला करता है। कतार `assistant-auto-queue.json` में रहती है (सिर्फ़ मालिक की फ़ाइल)। चैट ID `$DSH_HOME/storages/dsh-composer-plus/assistant.json` में और स्विच `assistant-switch.json` में रखा जाता है (सिर्फ़ मालिक की फ़ाइलें)। रिमाइंडर और ऑटोमेशन dsh के अपने शेड्यूल किए गए टास्क हैं। चैट जो मॉडल अनुरोध और वेब खोजें करती है, उनके सिवा कुछ भी इस Mac से बाहर नहीं जाता। असिस्टेंट को बॉट की तरह चलाने वाले स्विच अपनी स्थिति `assistant-free.json` और `assistant-notify.json` में रखते हैं (सिर्फ़ मालिक की फ़ाइलें)। **असिस्टेंट से चैट की खबरें** किसी दूसरी चैट के बारे में एक छोटी पंक्ति (उसका शीर्षक, प्रोजेक्ट और उसके आख़िरी जवाब या गड़बड़ी के ज़्यादा से ज़्यादा 300 अक्षर) असिस्टेंट चैट में डालता है, इसलिए वह टेक्स्ट भी असिस्टेंट के मॉडल को जाता है; इंतज़ार कर रही खबरें सिर्फ़ RAM में रहती हैं।
- **Damon वर्चुअल मेमोरी:** डिफ़ॉल्ट रूप से चालू। इसे `corvidkv` पैकेज वाला Python 3 चाहिए और इनके बिना यह कुछ नहीं करती। Host वाला हिस्सा असिस्टेंट चैट की एक कॉपी लोकल आर्काइव `$DSH_HOME/storages/dsh-composer-plus/corvid/` में रखता है: आपके संदेश और जवाब (हर एक के ज़्यादा से ज़्यादा 1,200 अक्षर) और टूल के नतीजे (हर एक के ज़्यादा से ज़्यादा 600 अक्षर), इसलिए यह आर्काइव उस चैट जितना ही निजी है। पहला रन सबसे नए 6,000 इवेंट लेता है; उसके बाद नए इवेंट हर मिनट जोड़े जाते हैं। कॉपी होने के बाद रोलबैक किया गया संदेश मॉडल को नहीं जाता, और अगला रन (हर मिनट एक बार) उसे आर्काइव से हटा देता है। असिस्टेंट चैट के एक टर्न में ज़्यादा से ज़्यादा 3 पुराने अंश (कुल मिलाकर ज़्यादा से ज़्यादा 3,000 अक्षर) छिपे हुए नोट के रूप में उस चैट के मॉडल को जाते हैं। स्विच आर्काइव के बगल में `corvid-switch.json` में है। इसे बंद करने पर कॉपी और नोट तुरंत रुक जाते हैं, और आर्काइव डिस्क पर रहता है।
- **निगरानी नियम और स्थायी जॉब:** डिफ़ॉल्ट रूप से चालू, लेकिन जब तक आप कोई नियम नहीं जोड़ते, ये कुछ नहीं करते। GitHub स्रोत (workflow रन, issue, pull request की टिप्पणियां) के लिए Host वाला हिस्सा आपका अपना GitHub CLI आपके `gh` लॉगिन से चलाता है और प्रोजेक्ट की `origin` रिपॉज़िटरी को सिर्फ़ पढ़ने वाले अनुरोध (`gh api --method GET`) भेजता है। लोकल स्रोत हैं: लोकल `main` ब्रांच, प्रोजेक्ट की `npm-audit.json` और किसी चैट में पूरे हुए `npm test` रन; नियम कभी टेस्ट शुरू नहीं करता। प्लान मांगने वाला नियम नई चैट शुरू करता है, इसलिए वह उस चैट के मॉडल को कॉल करता है। नियम `$DSH_HOME/storages/dsh-composer-plus/watchers.json` में और जॉब उसके बगल में `jobs/` में हैं (सिर्फ़ मालिक की फ़ाइलें)।
- **निदान:** डिफ़ॉल्ट रूप से चालू। पैनल सिर्फ़ मेटाडेटा दिखाता है: Composer Plus की अपनी कौन सी सेटिंग फ़ाइलें मौजूद हैं, उनका आकार और अनुमतियां, स्विच की स्थिति और गिनती। यह फ़ाइल की सामग्री, चैट का टेक्स्ट, सीक्रेट या पूरे पाथ नहीं दिखाता, और नेटवर्क पर कुछ नहीं भेजता। **JSON निर्यात करें** वही रिपोर्ट सिर्फ़ आपके क्लिक करने पर फ़ाइल में सहेजता है। स्विच `$DSH_HOME/storages/dsh-composer-plus/diagnostics.json` में है।
- **सुरक्षित फ़ाइलें:** सूची और स्विच `$DSH_HOME/storages/dsh-composer-plus/protected-files.json` में रहते हैं (सिर्फ़ मालिक की फ़ाइल)। जांच हर फ़ाइल टूल कॉल का सिर्फ़ पाथ (और उसका असली पाथ) पढ़ती है, फ़ाइल को कभी नहीं।
- **ब्लॉक की गई कमांड:** नियम और स्विच `$DSH_HOME/storages/dsh-composer-plus/blocked-commands.json` में रहते हैं (सिर्फ़ मालिक की फ़ाइल)। जांच हर `bash` और `pwsh` कॉल का सिर्फ़ कमांड टेक्स्ट पढ़ती है; यह न कुछ चलाती है, न कुछ भेजती है।
- **सीक्रेट इनपुट:** मान केवल जवाब के अनुरोध में कार्ड से (या Tether से, उस गेटवे के ज़रिए जो अनुरोध की सामग्री लॉग नहीं करता) Host तक जाता है। Host उसे `$DSH_HOME/storages/dsh-composer-plus/secrets/<यादृच्छिक नाम>` में लिखता है (फ़ोल्डर 0700, फ़ाइल 0600); प्रोजेक्ट, चैट लॉग या टूल परिणाम में कुछ नहीं जाता। Host उस चैट के बाद के टूल परिणामों में मान को `[secret]` से बदलने के लिए उसे मेमोरी में रखता है। फ़ाइल और यह प्रति चैट का टर्न खत्म होने पर और dsh शुरू होने पर हटा दी जाती हैं। स्विच पास की `secrets.json` फ़ाइल में है। एजेंट इस फ़ाइल के साथ जो कमांड चलाता है, वह मान को वहाँ भेज सकती है जहाँ वह कमांड भेजती है: यही इसका उद्देश्य है।
- **प्रोजेक्ट मेमोरी:** डिफ़ॉल्ट रूप से चालू है, क्योंकि असिस्टेंट अपने नोट यहीं रखता है। इसे **सेटिंग → Composer Plus** में बंद करें। आपने बंद किया तो वह बंद ही रहती है। **मेमोरी के अपने आप आने वाले सुझाव** टर्न पूरा होने के बाद नोट सेव कर सकते हैं। नोट `$DSH_HOME/storages/dsh-composer-plus/memory/` में Markdown फ़ाइलें हैं (सिर्फ़ मालिक के लिए): हर प्रोजेक्ट फ़ोल्डर के लिए `projects/<id>/` (`<id>` फ़ोल्डर के असली पाथ का हैश है; `project.json` में फ़ोल्डर लिखा रहता है), `global/`, `journal.jsonl` (हर बदलाव, पहले और बाद वाली लाइन के साथ) और `reviewed.json` (हर चैट के लिए पुराना समीक्षा कर्सर, अब इस्तेमाल नहीं होता)। प्रोजेक्ट फ़ोल्डर में कुछ नहीं लिखा जाता। जो नोट कुंजी, टोकन, पासवर्ड या पहचान संख्या जैसे दिखते हैं, वे अस्वीकार होते हैं। किसी प्रोजेक्ट के नोट उस फ़ोल्डर की हर नई चैट के सिस्टम प्रॉम्प्ट में जाते हैं, इसलिए वे उस चैट के हर अनुरोध के साथ मॉडल तक पहुंचते हैं। स्विच उसी जगह `memory.json` में है। जब तक आप **बदलावों का प्रीव्यू** नहीं दबाते, **मेमोरी खोलें** कुछ नहीं भेजता; दबाने पर यह दिखाए गए नोट और आपका टेक्स्ट बिना टूल वाले एक अनुरोध में dsh के डिफ़ॉल्ट मॉडल को भेजता है। बदलाव सिर्फ़ **लागू करें** पर लिखे जाते हैं, जर्नल में `editor` के साथ। Tether उसी रूट से नोट पढ़ता और बदलता है। **मेमोरी वर्शन इतिहास** (डिफ़ॉल्ट रूप से चालू) हर सेव से पहले मेमोरी फ़ाइलों की एक कॉपी उनके पास `memory/history/` में रखता है (केवल मालिक की फ़ाइलें, हर मेमोरी के लिए नवीनतम 50); यह किसी मॉडल को कुछ नहीं भेजता। **मेमोरी को AGENTS.md में एक्सपोर्ट करें** किसी मॉडल को कुछ नहीं भेजता और केवल **AGENTS.md लिखें** पर क्लिक करने पर लिखता है: यह उस मेमोरी के प्रोजेक्ट फ़ोल्डर की `AGENTS.md` ही पढ़ता और लिखता है (केवल फ़ोल्डर के अंदर की सामान्य फ़ाइल, बाहर जाने वाले सिमलिंक से कभी नहीं), और केवल उसका चिह्नित भाग बदलता है। **पुराने मेमोरी नोट्स खोजें** किसी मॉडल को कुछ नहीं भेजता और कुछ नहीं लिखता: यह प्रोजेक्ट फ़ोल्डर के अंदर के पाथ realpath से जाँचता है (कोई फ़ाइल पढ़ी नहीं जाती), `package.json` को केवल फ़ोल्डर के अंदर की सामान्य फ़ाइल के रूप में पढ़ता है, और वहाँ एक बार `git for-each-ref` चलाता है। **इस चैट में मेमोरी का उपयोग न करें** हर उस चैट को जिसके लिए आप इसे बंद करते हैं, पास की `memory-chats.json` में रखता है (केवल मालिक की फ़ाइल, नवीनतम 500); ऐसी चैट अपने मॉडल को कोई मेमोरी नहीं भेजती। **मेमोरी के अपने आप आने वाले सुझाव** डिफ़ॉल्ट रूप से चालू है। प्रोजेक्ट मेमोरी चालू होनी चाहिए। हर टर्न पूरा होने के बाद चैट का अपना मॉडल आपके लिखे नए संदेश पढ़ता है और लंबे समय तक काम आने वाले अधिकतम 10 नोट अपने आप सेव करता है। कोई विंडो नहीं खुलती और कोई सवाल नहीं आता। हर नोट में उस चैट और संदेश का लिंक होता है जिससे वह आया। नया नोट पहले परख पर रहता है (**मेमोरी खोलें** में **परख पर** लिखा दिखता है): वह बाद की चैट के प्रॉम्प्ट या `AGENTS.md` में नहीं जाता, लेकिन एजेंट उसे `memory_recall` से ढूँढ लेता है। जब आप वही बात किसी दूसरी चैट में या किसी दूसरे दिन फिर कहते हैं, तो वह स्थायी हो जाता है। आगे के लिए नियम (जैसे "अब से") तुरंत स्थायी होता है। जब आप कहते हैं कि परख पर रखा नोट गलत है, तो वह हटा दिया जाता है। नोट देखने, सुधारने या हटाने के लिए **मेमोरी खोलें** का उपयोग करें। इस सुविधा को सेटिंग → Composer Plus में बंद करें। सिर्फ़ वे नए संदेश पढ़े जाते हैं जो आपने मुख्य चैट में लिखे। एक छोटी Python जाँच (`memory-candidates.py`) उन संदेशों को चुनती है जिनमें लंबे समय तक रहने वाला तथ्य हो सकता है। Python 3 या ऐसा संदेश न होने पर कोई कॉल नहीं होती। मॉडल को ये संदेश और प्रोजेक्ट व ग्लोबल नोट बिना टूल वाली एक कॉल में मिलते हैं। कुंजी या पासवर्ड जैसे दिखने वाले संदेश, फ़ोर्क की कॉपी की गई हिस्ट्री, वापस लिए गए संदेश, एजेंट के जवाब और Damon के दिए काम नहीं भेजे जाते।
- **बैकअप:** कुछ भी आपके कंप्यूटर से बाहर नहीं जाता। आर्काइव `~/.dsh/backups` में जाते हैं, जो dsh होम का `backups` फ़ोल्डर है (सिर्फ़ मालिक की फ़ाइलें; आर्काइव में यह फ़ोल्डर शामिल नहीं होता)। सीक्रेट आर्काइव में नहीं होते: क्रेडेंशियल फ़ाइलें (`.credentials.yaml`, `.env`), की फ़ाइलें (`.pem`, `.key`, `.p12`, `.pfx`) और yml फ़ाइलों में token, secret, password और API key सेटिंग के मान मास्क किए जाते हैं; उनकी असली कॉपी उसी फ़ोल्डर के `composer-plus-vault/<archive>/` में (सिर्फ़ मालिक के लिए), सिर्फ़ इसी कंप्यूटर पर रहती हैं। **दूसरे कंप्यूटर के लिए** कोई vault कॉपी नहीं करता: वे सीक्रेट वहां फिर से डालें। आपके चैट लॉग, सेटिंग और dsh होम का बाकी हिस्सा आर्काइव में जैसे हैं वैसे ही रहते हैं: फ़ोल्डर को `$DSH_HOME` की तरह ही निजी रखें। बैकअप फ़ाइलों को `O_NOFOLLOW | O_NONBLOCK` से पढ़ता है; symlink को लिंक के रूप में सेव किया जाता है (उसके टारगेट तक कभी नहीं जाया जाता), और FIFO या डिवाइस छोड़ दिया जाता है। अपने-आप बैकअप का स्विच और सेटिंग `$DSH_HOME/storages/dsh-composer-plus/auto-backup.json` में हैं, रेस्क्यू कंसोल का स्विच `rescue-console.json` में है, और dsh चलते समय `running/host-<pid>.json` में हर dsh प्रोसेस दर्ज रहता है (रेस्क्यू कंसोल इन्हें पढ़कर बहाली से मना करता है)।
- **रेस्क्यू कंसोल:** टर्मिनल का एक मेन्यू; यह कोई नेटवर्क पोर्ट नहीं खोलता। बहाली सिर्फ़ dsh होम के बगल में एक नए फ़ोल्डर में लिखती है (फ़ाइलें `O_EXCL | O_NOFOLLOW` के साथ, symlink सबसे आखिर में और उनके टारगेट तक कभी नहीं जाया जाता), और ऐसा आर्काइव मना कर देती है जिसमें असुरक्षित नाम (`..`, absolute पाथ), डिवाइस या FIFO, एक से ज़्यादा टॉप फ़ोल्डर, या किसी लिंक के नीचे की एंट्री हो।

## समस्या निवारण

- **macOS पर सूचनाएं नहीं आतीं:** सिस्टम सेटिंग → सूचनाएं → DeepSeek Harness → अनुमति दें। सूचनाओं को स्क्रीन पर बनाए रखने के लिए अलर्ट चुनें।
- **dsh अपडेट के बाद ▶, कतार हैंडल, प्रोजेक्ट की स्थिति, हाल के प्रोजेक्ट का विकल्प, सभी प्रोजेक्ट छोटे करें, पाथ कॉपी करें, प्रोजेक्ट खोज बॉक्स, अगले संदेश का अनुमान, टाइप करते समय पूरा करने वाला टेक्स्ट, इस चैट के लिए अनुमति दें या राइट-क्लिक गायब है:** ये dsh के मौजूदा HTML से जुड़ते हैं, क्योंकि dsh में अभी इनके लिए कोई जगह (slot) नहीं है। अगर dsh वह मार्कअप बदलता है, तो ये खुद छिप जाते हैं; और कुछ नहीं टूटता। कृपया एक [issue](https://github.com/furkancak1r/dsh-composer-plus/issues) खोलें।
- **"अपडेट विफल रहा" या "npm से इंस्टॉल नहीं की गई थी":** लोकल फ़ोल्डर से लिंक की गई या नाम बदली गई कॉपी खुद को अपडेट नहीं कर सकती; सेटिंग → प्लगइन से `dsh-composer-plus` फिर से इंस्टॉल करें। नहीं तो संदेश में pnpm की गड़बड़ी की पहली पंक्ति दिखती है; **अपडेट जांचें** फिर से कोशिश करता है।
- **मोबाइल कनेक्ट कहता है कि गेटवे नहीं चल रहा है:** "no IPv4 address on en0" का मतलब है कि इस Mac का कोई Wi-Fi/Ethernet पता नहीं है। "EADDRINUSE" का मतलब है कि कोई दूसरा dsh (या ऐप) पोर्ट 19390 या 19391 इस्तेमाल कर रहा है। एक समय में सिर्फ़ एक dsh मोबाइल कनेक्ट चला सकता है।
- **मोबाइल कनेक्ट, रीस्टार्ट के बाद जारी रखें या कंटेंट में खोज "dsh रीस्टार्ट करें" कहता है:** dsh चलते समय प्लगइन अपडेट हुआ (या, कंटेंट में खोज के लिए, आपने स्विच बदला); नई स्थिति रीस्टार्ट के बाद लोड होती है।
- **खोज सिर्फ़ शीर्षक ढूंढती है:** कंटेंट में खोज बंद है, या इसे चालू करने या प्लगइन इंस्टॉल करने के बाद dsh रीस्टार्ट नहीं हुआ, या वह शब्द सिर्फ़ किसी टूल आउटपुट में है ([सीमाएं](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/limits/hi.md) देखें)।
- **मेरे संदेशों पर ↶ बटन नहीं है:** टर्न रोलबैक बंद है, चैट एक सबएजेंट चैट है, या dsh-rewind-plugin इंस्टॉल है (उसका ↶ बटन इस्तेमाल करें)। अपडेट के बाद dsh रीस्टार्ट करें।
- **चैट और फ़ाइलें धूसर (बंद) दिखता है:** प्रोजेक्ट git रिपॉज़िटरी नहीं है, उस संदेश से पहले का कोई स्नैपशॉट नहीं है (संदेश प्लगइन से पुराना है, या 50 सबसे नए स्नैपशॉट ने उसकी जगह ले ली), या कोई फ़ाइल नहीं बदली।
- **हटाएं कहता है कि किसी दूसरे dsh में यह चैट खुली है:** उसी dsh होम पर चल रहा दूसरा dsh चैट का लॉक रखता है। वह विंडो या dsh बंद करें, फिर से हटाएं। तब तक चैट आर्काइव में रहती है।
- **"Tailscale only" चालू करने के बाद मेरा iPhone कनेक्ट नहीं हो पाता:** Mac और iPhone दोनों पर Tailscale चालू होना चाहिए। Mac पर यह बंद हो, तो मोबाइल कनेक्ट पैनल चेतावनी दिखाता है। एक्सेस लॉग मना की गई हर कोशिश उसके कारण के साथ दिखाता है।
- **रीस्टार्ट के बाद कोई चैट जारी नहीं रही:** dsh बंद होते समय रीस्टार्ट के बाद जारी रखें बंद था, आपने वह टर्न खुद रोका था, टर्न खत्म हो चुका था (पूरा या विफल), चैट आर्काइव थी, या 20 से ज़्यादा चैट चल रही थीं (सबसे नई 20 जारी रहती हैं)।
- **रीस्टार्ट के बाद कतार खाली है:** dsh खुद बंद होते समय कतार खाली कर देता है। रीस्टार्ट के बाद जारी रखें उसे सिर्फ़ उसी चैट में वापस रखता है जिसे वह जारी रखता है; दूसरी चैट में संदेश फिर से भेजें। बंद होने से ठीक पहले हटाया गया संदेश वापस आ सकता है: उसे फिर से हटाएं।
- **GitHub इश्यू खोलें "gh could not open the issue" कहता है:** यह संदेश `gh` की अपनी पहली पंक्ति है। टर्मिनल में `gh auth status` चलाएं और `gh auth login` से लॉग इन करें; चैट के फ़ोल्डर में GitHub रिमोट होना चाहिए (`git remote -v`)। "not installed or not on the PATH of dsh" का मतलब है कि dsh को `gh` नहीं मिला: इसे इंस्टॉल करें, या dsh को ऐसे टर्मिनल से शुरू करें, जिसमें `gh` काम करता हो।
- **इश्यू रिपोर्ट करें "gh could not open the issue" कहता है:** यह संदेश `gh` की अपनी पहली पंक्ति है। टर्मिनल में `gh auth status` चलाएं और `gh auth login` से लॉग इन करें। या **इसके बजाय GitHub पर खोलें** पर क्लिक करें: GitHub का अपना नया इश्यू पेज ड्राफ़्ट भरे हुए खुलता है, और आप उसे वहीं सबमिट करते हैं।
- **चैट पंक्ति पर ब्रांच लेबल नहीं है:** साइडबार “एक ही सूची में” व्यू में नहीं है (“वर्कस्पेस” और “वर्कस्पेस ट्री” में किसी भी चैट पंक्ति पर लेबल नहीं दिखता), यह वर्शन इंस्टॉल करने के बाद से उस चैट में कोई टर्न नहीं हुआ, उसका फ़ोल्डर git रिपॉज़िटरी नहीं है, या **चैट पंक्तियों पर Git ब्रांच** बंद है। अपडेट के बाद dsh रीस्टार्ट करें (ब्रांच Host वाला हिस्सा दर्ज करता है)।
- **लक्ष्य जांच बताती है कि टेस्ट कोड 127 या "not found" के साथ बंद हुआ:** Finder या Dock से शुरू किए गए dsh का PATH आपके टर्मिनल से छोटा हो सकता है, इसलिए उसे `npm`, `pnpm` या `cargo` नहीं मिलता। dsh को टर्मिनल से शुरू करें, या **लक्ष्य जांच** → **संपादित करें** में पूरे पाथ के साथ अपनी टेस्ट कमांड सेट करें। **अभी चलाएं** नतीजा तुरंत दिखाता है।
- **लक्ष्य बंद नहीं होता और एजेंट काम करता रहता है:** **लक्ष्य जांच** को कोई विफल टेस्ट या अधूरा काम मिला; लक्ष्य के नीचे की पंक्ति वजह दिखाती है (ब्योरा देखने के लिए नतीजे पर पॉइंटर ले जाएं)। वजह या टेस्ट कमांड ठीक करें, या `/goal` या लक्ष्य बार से लक्ष्य खुद पूरा करें (उसकी जांच नहीं होती)।
- **रिलीज़ के तुरंत बाद इंस्टॉल विफल होता है:** वर्शन जोड़ें (`dsh-composer-plus@1.59.0`), ऊपर इंस्टॉल वाला नोट देखें।
- **अभी बैकअप लें कहता है "बैकअप की दूसरी कार्रवाई चल रही है":** किसी दूसरी dsh विंडो में या रेस्क्यू कंसोल में कोई कार्रवाई चल रही है (दोनों बैकअप फ़ोल्डर में एक लॉक फ़ाइल, `.composer-plus.lock`, साझा करते हैं)। उसके पूरा होने का इंतज़ार करें। अगर कोई कार्रवाई नहीं चल रही, तो अगली क्लिक पर बंद हो चुकी प्रोसेस का लॉक ले लिया जाता है।
- **रेस्क्यू कंसोल कहता है "dsh is running":** पहले dsh बंद करें। अगर dsh सच में बंद है, तो संदेश में बताई गई फ़ाइल किसी क्रैश के बाद बची रह गई है: उसे हटाएं और फिर से कोशिश करें।
- **बहाली के बाद dsh शुरू नहीं होता या कोई प्लगइन नहीं है:** किसी प्रोफ़ाइल के प्लगइन पैकेज फिर से इंस्टॉल करने होंगे। बहाली के बाद रेस्क्यू कंसोल यह करने का विकल्प देता है; या `$DSH_HOME/profiles/` के नीचे के हर उस फ़ोल्डर में `pnpm install` चलाएं, जिसकी सूची वह दिखाता है। जो सीक्रेट vault में नहीं थे (दूसरा कंप्यूटर), उन्हें फिर से डालना होगा: कंसोल उनकी सूची दिखाता है।

- **लक्ष्य जारी रखें** लक्ष्य को तभी फिर से तैयार करता है जब उसका चक्र समाप्त हो जाए, लक्ष्य अभी भी सक्रिय हो और कोई टर्न न चल रहा हो; बिना नए ईवेंट वाले चक्र कुछ प्रयासों के बाद रुक जाते हैं। डिफ़ॉल्ट रूप से चालू है और होस्ट इसे goal-continue.json में रखता है।

## सीमाएं

हर सुविधा की ज्ञात सीमाएं एक अलग पेज पर हैं: [सीमाएं](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/limits/hi.md)।

## अक्सर पूछे जाने वाले सवाल

### मर्ज के बाद भी वर्कट्री क्यों है?

**मर्ज किए गए वर्कट्री साफ़ करें** — डिफ़ॉल्ट रूप से बंद। केवल चालू करने के बाद Composer Plus के बनाए साफ़ वर्कट्री और उसकी स्थानीय ब्रांच को अपने आप हटाता है। ब्रांच में नए कमिट आने चाहिए और फिर आखिरी कमिट चेक आउट की गई main के इतिहास में शामिल होना चाहिए। रिकवरी के लिए स्थानीय कॉपी रहती है। स्क्वैश करने पर आखिरी कमिट main के इतिहास से बाहर रह सकता है। **बदलाव** → **ट्री** दिखा सकता है कि किसी ब्रांच के कितने कमिट का मेल main में है, लेकिन सफ़ाई उस संख्या का इस्तेमाल नहीं करती। जारी काम, स्थानीय फ़ाइलें या अस्पष्ट स्वामित्व भी सफ़ाई रोक सकते हैं। रिमोट ब्रांच और शेल की अनुमतियाँ नहीं बदलतीं। मॉडल को कॉल नहीं किया जाता।

### दोबारा शुरू करने के बाद जॉब क्यों अवरुद्ध हुआ?

अगर कार्रवाई का असर निश्चित नहीं है तो dsh उसे दोहराने से रोकता है। पहले इतिहास और संबंधित चैट या कार्य जाँचें। कार्य बनाने के लिए PDOS चालू होना चाहिए और ठीक एक प्रोजेक्ट की रूट मेल खानी चाहिए। स्थायी जॉब चालू करने से नए प्रॉम्प्ट की अनुमति नहीं मिलती।

### अपने आप शुरू होने का विकल्प चालू करते ही dsh क्यों नहीं खुला?

बदलाव अगले लॉगिन पर लागू होता है। तुरंत दूसरी कॉपी शुरू नहीं होती।

### निगरानी नियम ने कार्रवाई क्यों छोड़ी?

शांत समय, सक्रिय समय और बची हुई सीमा जाँचें। एक ही वर्कस्पेस, स्रोत, कुंजी और घटना का संयोजन विफलता पर भी एक बार गिना जाता है। कार्य के लिए PDOS चालू होना चाहिए और ठीक एक प्रोजेक्ट की रूट मेल खानी चाहिए। नई चैट में `/plan` सफल होने पर ही बिना बदलाव किए योजना सुझाने को कहा जाता है।

**Damon पैनल में कोई पुरानी प्रविष्टि क्यों नहीं दिख रही है?** बिना प्रोजेक्ट वाली पुरानी प्रविष्टियाँ देखने और वैश्विक स्वीकृतियाँ संभालने के लिए सभी प्रोजेक्ट चुनें। बोर्ड और Damon में प्रोजेक्ट का चयन साझा है। अगर चुना हुआ प्रोजेक्ट हट जाता है, तो बोर्ड खाली रहता है और नया कार्य बनाना बंद रहता है। कोई दूसरा प्रोजेक्ट या सभी प्रोजेक्ट खुद चुनें। आज में बोर्ड का चयन लागू होता है। जिन कार्यों का प्रोजेक्ट स्पष्ट नहीं है, उन्हें देखने के लिए सभी प्रोजेक्ट चुनें।

### PDOS ने दोबारा प्रयास क्यों रोका?

अगर भेजने की पुष्टि नहीं हुई तो जुड़ी चैट देखें। अनुरोध पहुँच चुका हो सकता है। दोबारा प्रयास के लिए पिछले रन की जाँच में विफलता दर्ज होनी चाहिए और एजेंट चल नहीं रहा होना चाहिए। स्वायत्तता स्तर 3 या अधिक पर PDOS तैयार कार्यों को तुरंत जाँचता है, रुके हुए कार्य छोड़ता है और अलग प्रोजेक्ट फ़ोल्डरों में एक साथ दो कार्य अपने-आप शुरू कर सकता है। एक ही फ़ोल्डर या उसके भीतर के फ़ोल्डरों में कार्य बारी-बारी से चलते हैं।

### काम कतार में क्यों रह गया?

डेस्कटॉप पर कतार की स्वचालित समीक्षा चालू रहने दें (डिफ़ॉल्ट), फ़िल्टर में प्रोजेक्ट चुनें और संदेश बॉक्स खाली रखें। आपको सौंपे गए पात्र कार्ड पर “असिस्टेंट को सौंपें” चुनें और दो मिनट की अनुमति मान्य रहते हुए ड्राफ़्ट बिना बदलाव के भेजें। प्रोजेक्ट चैट सीधे शुरू होती है। इसके लिए Damon की एक और बारी या दोबारा मंज़ूरी की ज़रूरत नहीं होती। हाथ से लिखे कमांड और मॉडल के टूल की अनुमतियाँ नहीं बदलतीं। चैट में केवल पढ़ने की पाबंदी बनी रहती है और मंज़ूरी माँगी जाती है (ask)। अनुमति खत्म होने या अनुरोध विफल होने पर दोबारा कोशिश से पहले काम जाँचें। Tether ड्राफ़्ट सामान्य चैट से भेजता है।

चालू रहने पर Damon के नए पात्र आइटम बिना याद दिलाए अपने आप कतार में आ जाते हैं; एक बैच अधिकतम 8 सटीक काम शुरू करता है (प्रोजेक्ट के लिए branch:true के साथ chat_new, बिना असाइन के लिए subagent) और केवल कतार द्वारा सटीक रूप से अधिकृत कॉल के लिए Composer Plus का अपना पूछताछ कार्ड छोड़ता है; लाइव डिप्लॉय जैसे आइटम बाहर रहते हैं और उन्हें अभी भी स्पष्ट मंजूरी चाहिए। प्रोजेक्ट के लिए `Queue: [workspaceId] title` में वर्कस्पेस आईडी और सटीक शीर्षक भेजें। बिना प्रोजेक्ट के `Queue: title` इस्तेमाल करें। दो प्रोजेक्ट में एक जैसा शीर्षक हो तो वर्कस्पेस बताएं। अस्पष्ट मिलान छोड़ दिए जाते हैं। हर पात्र कार्य को शुरू करने का अधिकतम एक प्रयास होता है। dsh की मंज़ूरियाँ लागू रहती हैं। प्रयास का मतलब कार्य पूरा होना नहीं है। समीक्षा रोकने से लंबित कतार साफ़ होती है, शुरू हो चुका काम वापस नहीं होता।

**DeepSeek Harness में बदलाव / git डिफ़ पैनल कैसे जोड़ें?** `dsh-composer-plus` इंस्टॉल करें, फिर दायां साइडबार → `+` → **बदलाव**।

**क्या dsh मेरे प्रोजेक्ट के लिए Tinder कार्ड की तरह स्वाइप करके सुविधाएं सुझा सकता है?** हां: दायां साइडबार → `+` → **सुविधाओं के आइडिया** → **सुविधाएं सुझाएं**। सुविधा की योजना बनाने वाली नई चैट शुरू करने के लिए दाएं स्वाइप करें; बिना प्लान के सुविधा को तुरंत बनाने वाली चैट शुरू करने के लिए **▶ अभी बनाएं** पर क्लिक करें; छोड़ने के लिए बाएं स्वाइप करें।

**क्या dsh की साइडबार खोज किसी चैट को सिर्फ़ शीर्षक से नहीं, बल्कि उसके संदेशों के किसी शब्द से भी ढूंढ सकती है?** हां, **कंटेंट में खोज** के साथ (डिफ़ॉल्ट रूप से चालू): प्लगइन इंस्टॉल करने के बाद dsh एक बार रीस्टार्ट करें, फिर **वर्कस्पेस** के पास का आवर्धक लेंस इस्तेमाल करें। मिलने वाली चैट शब्द के आसपास का टेक्स्ट दिखाती हैं।

**क्या मैं OpenCode या Claude Code की तरह कोई टर्न वापस लेकर अपना प्रॉम्प्ट बदल सकता हूं?** हां, **टर्न रोलबैक** के साथ: संदेश पर **↶** पर क्लिक करें, **चैट और फ़ाइलें** चुनें, कंपोज़र में वापस आया टेक्स्ट बदलें और उसे भेजें।

**क्या मैं चैट को आर्काइव करने की जगह हटा सकता हूं?** हां, **चैट हटाएं** के साथ: **…** → **हटाएं…**। इतिहास ट्रैश में जाता है, इसलिए गलती होने पर उसे वापस लाया जा सकता है।

**मैं कैसे देखूं कि कोई चैट किस प्रोजेक्ट की है?** कंपोज़र के नीचे की पंक्ति देखें: **कंपोज़र में प्रोजेक्ट का नाम** (डिफ़ॉल्ट रूप से चालू) के साथ यह प्रोजेक्ट के नाम से शुरू होती है। फ़ोल्डर का पाथ देखने के लिए उस पर पॉइंटर ले जाएं।

**dsh कंपोज़र में ↑/↓ से संदेश इतिहास कैसे पाएं?** यह प्लगइन इंस्टॉल करें; खाली कंपोज़र में `↑` / `↓` भेजे गए संदेशों में आगे-पीछे जाते हैं। dsh 0.2.3 और बाद के वर्शन `↑` / `↓` से पिछले संदेश खुद वापस लाते हैं, इसलिए वहां **इनपुट इतिहास** डिफ़ॉल्ट रूप से बंद रहता है। इसे **सेटिंग → Composer Plus** में तभी चालू करें, जब आप चाहते हों कि ये कुंजियां Composer Plus संभाले।

**"continue" टाइप किए बिना रुका हुआ या विफल dsh टर्न कैसे जारी रखें?** इस प्लगइन के साथ, रुके हुए, विफल या बीच में कटे टर्न के बाद भेजें बटन **▶** बन जाता है; एक क्लिक से टर्न फिर से शुरू होता है।

**क्या dsh बंद करके दोबारा खोलने पर चल रही चैट जारी रहती हैं?** अपने आप नहीं: dsh ऐसे टर्न को बीच में रुका हुआ मार्क करता है और इंतज़ार करता है (लक्ष्य भी `/goal resume` का इंतज़ार करता है)। **सेटिंग → Composer Plus → रीस्टार्ट के बाद जारी रखें** डिफ़ॉल्ट रूप से चालू है: तब dsh बंद होते समय जो चैट काम कर रही थीं, वे अगली बार शुरू होने पर अपने आप जारी रहती हैं। इसे रोकने के लिए वहीं बंद करें।

**अनुमान कौन-सा मॉडल लिखता है?** वह मॉडल, जिसे आप **सेटिंग → Composer Plus → अगले संदेश का अनुमान → मॉडल** में चुनते हैं। यह सूची dsh की अपनी मॉडल सूची है। **dsh डिफ़ॉल्ट** dsh के डिफ़ॉल्ट मॉडल के अनुसार चलता है। अगर dsh चुने गए मॉडल को अब सूची में नहीं दिखाता, तो अनुमान डिफ़ॉल्ट मॉडल इस्तेमाल करता है। **टाइप करते समय पूरा करें** का अपना **मॉडल** मेन्यू है: **अगले संदेश के अनुमान जैसा** (डिफ़ॉल्ट) अनुमान वाले मॉडल के अनुसार चलता है; कोई दूसरा चुनाव सिर्फ़ पूरा करने के सुझावों के लिए इस्तेमाल होता है। अगर dsh वह मॉडल अब सूची में नहीं दिखाता, तो पूरा करने के सुझाव अनुमान वाला मॉडल इस्तेमाल करते हैं।

**क्या dsh मेरा प्रॉम्प्ट भेजने से पहले उसे बेहतर कर सकता है, जैसे Roo Code या Augment का Enhance prompt बटन?** हां, **प्रॉम्प्ट बेहतर करें** के साथ (डिफ़ॉल्ट रूप से चालू): कोई मोटा-मोटा अनुरोध टाइप करें और मॉडल मेन्यू के पास जादुई छड़ी पर क्लिक करें। यह इस चैट और प्रोजेक्ट को संदर्भ के रूप में इस्तेमाल करके, आपकी भाषा में टेक्स्ट दोबारा लिखता है, और उसे भेजता नहीं। `Cmd/Ctrl+Z` या **सुधार वापस लें** आपका टेक्स्ट वापस लाता है। इसका मॉडल **सेटिंग → Composer Plus → प्रॉम्प्ट बेहतर करें → मॉडल** में चुनें।

**क्या एजेंट को अपना काम खुद पूरा मार्क करने से रोका जा सकता है, जैसे loop engineering के सत्यापक लूप में?** हां, **लक्ष्य जांच** के साथ (डिफ़ॉल्ट रूप से चालू): `/goal` से एक लक्ष्य शुरू करें। जब एजेंट कहता है कि लक्ष्य पूरा हो गया, तो प्रोजेक्ट के टेस्ट चलते हैं और एक स्वतंत्र मॉडल कॉल चैट के आधार पर लक्ष्य जांचती है; अगर इनमें से कोई विफल होता है, तो लक्ष्य खुला रहता है और एजेंट वजह पढ़ता है। लक्ष्य के नीचे की **लक्ष्य जांच** पंक्ति में **संपादित करें** से अपनी टेस्ट कमांड, समय सीमा या टोकन सीमा सेट करें।

**क्या एजेंट DS Bot की मेमोरी की तरह अलग-अलग चैट में मेरी पसंद याद रख सकता है?** डिफ़ॉल्ट रूप से चालू है (असिस्टेंट अपने नोट यहीं रखता है)। इसे **सेटिंग → Composer Plus** में बंद करें। आपने बंद किया तो वह बंद ही रहती है। **मेमोरी के अपने आप आने वाले सुझाव** टर्न पूरा होने के बाद नोट सेव कर सकते हैं। नई चैट प्रोजेक्ट के सेव किए गए नोट पढ़ती है। एजेंट से कुछ याद रखने को कहें, वह उसे तुरंत सेव कर देता है। नोट देखने या बदलने के लिए उसी पंक्ति में **मेमोरी खोलें** दबाएँ और लिखें कि क्या बदलना है।

**मैंने या AI ने मेमोरी में गलत बदलाव किया। क्या पुराने नोट्स वापस मिल सकते हैं?** हाँ, **मेमोरी वर्शन इतिहास** से (डिफ़ॉल्ट रूप से चालू): **मेमोरी खोलें** में प्रोजेक्ट चुनें, फिर **इतिहास**। बदलाव से पहले का वर्शन चुनें ताकि दिखे कि क्या वापस आएगा, फिर **रीस्टोर करें**।

**क्या मैं प्रोजेक्ट मेमोरी अपनी टीम या दूसरे एजेंट टूल के साथ साझा कर सकता हूँ?** हाँ, **मेमोरी को AGENTS.md में एक्सपोर्ट करें** से (डिफ़ॉल्ट रूप से चालू): **मेमोरी खोलें** में प्रोजेक्ट चुनें, फिर **AGENTS.md में एक्सपोर्ट करें**। diff जाँचें, फिर **AGENTS.md लिखें**, और फ़ाइल commit करें।

**क्या AI किसी लंबी चैट से बताने लायक बातें सुझा सकता है?** **मेमोरी के अपने आप आने वाले सुझाव** डिफ़ॉल्ट रूप से चालू है। प्रोजेक्ट मेमोरी चालू होनी चाहिए। हर टर्न पूरा होने के बाद चैट का अपना मॉडल आपके लिखे नए संदेश पढ़ता है और लंबे समय तक काम आने वाले अधिकतम 10 नोट अपने आप सेव करता है। कोई विंडो नहीं खुलती और कोई सवाल नहीं आता। हर नोट में उस चैट और संदेश का लिंक होता है जिससे वह आया। नया नोट पहले परख पर रहता है (**मेमोरी खोलें** में **परख पर** लिखा दिखता है): वह बाद की चैट के प्रॉम्प्ट या `AGENTS.md` में नहीं जाता, लेकिन एजेंट उसे `memory_recall` से ढूँढ लेता है। जब आप वही बात किसी दूसरी चैट में या किसी दूसरे दिन फिर कहते हैं, तो वह स्थायी हो जाता है। आगे के लिए नियम (जैसे "अब से") तुरंत स्थायी होता है। जब आप कहते हैं कि परख पर रखा नोट गलत है, तो वह हटा दिया जाता है। नोट देखने, सुधारने या हटाने के लिए **मेमोरी खोलें** का उपयोग करें। इस सुविधा को सेटिंग → Composer Plus में बंद करें।

**क्या मैं अपनी सभी चैट को कानबान बोर्ड की तरह देख सकता हूं और वहीं से नई चैट शुरू कर सकता हूं?** हां, **टास्क बोर्ड** से (डिफ़ॉल्ट रूप से चालू): इसे बाएं साइडबार में खोलें। हर चैट **प्रगति में**, **समीक्षा** (वह आपका इंतज़ार कर रही है) या **पूरा हुआ** में एक कार्ड है। **नया टास्क** प्रोजेक्ट में dsh की नई चैट खोलता है, और आपका पहला संदेश जाने पर बोर्ड लौट आता है; चैट खोले बिना जवाब देने के लिए नारंगी कार्ड पर **जवाब दें** पर क्लिक करें। **पूरा हुआ** में **सब हटाएं** पहले पूछता है और आपके पढ़े हुए खत्म हुए कार्ड बोर्ड से हटाता है; **पहले जैसा करें** और **हटाए गए (N)** उन्हें वापस लाते हैं, और चैट dsh में बनी रहती हैं।

**क्या मुझे ऐसी निजी असिस्टेंट चैट मिल सकती है जो मुझे याद दिलाए और मेरी दूसरी चैट संभाले?** हां, **असिस्टेंट** से (डिफ़ॉल्ट रूप से चालू): बाएं साइडबार में Damon पर क्लिक करें। यह dsh के शेड्यूल किए गए टास्क से रिमाइंडर सेट करता है, वेब पर खोजता है, आपकी चैट की सूची दिखाता है और उन्हें पढ़ता है, और किसी चैट को संदेश भेजना या चैट शुरू करना, रोकना या आर्काइव करना सिर्फ़ आपकी मंज़ूरी के बाद करता है। इसके दो अपवाद हैं: **कतार की स्वचालित समीक्षा** (डिफ़ॉल्ट रूप से चालू) कतार के टास्क खुद शुरू करती है, और dsh के ऑटो रिव्यू एक्सेस मोड में ऑटो रिव्यू फ़ैसला करता है। अपनी प्रोफ़ाइल इसकी प्रोजेक्ट मेमोरी में, विषय “profil” में रखें।

**क्या असिस्टेंट मेरी चैट सूची से बाहर रहकर बॉट की तरह काम कर सकता है?** हां। **चैट से अलग असिस्टेंट** उसकी चैट को साइडबार की सूची से हटाता है और उसकी स्थिति Damon पंक्ति पर दिखाता है (आपका इंतज़ार करते समय नारंगी)। **असिस्टेंट में सिर्फ़ संदेश** उसके काम के चरण छिपाता है। **असिस्टेंट हमेशा खाली** उससे हर लंबा चरण बैकग्राउंड सबएजेंट को दिलवाता है, इसलिए वह तुरंत जवाब देता है। **असिस्टेंट से चैट की खबरें** (डिफ़ॉल्ट रूप से चालू, टोकन खर्च करता है) से, जब कोई दूसरी चैट पूरी होती है, विफल होती है या आपका इंतज़ार करती है, तो असिस्टेंट आपको बताता है। इसे **सेटिंग → Composer Plus** में बंद करें। डिफ़ॉल्ट (**सिर्फ़ ऑटोमेशन**) में वह सिर्फ़ उन टर्न के बारे में बताता है जिन्हें किसी शेड्यूल किए गए टास्क ने शुरू किया (आपकी शुरू की गई चैट में भी), ऐसे हर टर्न के बाद, जैसे कोई सबएजेंट रिपोर्ट करता है; सभी चैट के बारे में सुनने के लिए **इनके बारे में बताएं** में **सभी चैट** चुनें।

**क्या dsh, dsh-backup की तरह, मेरी चैट और सेटिंग का बैकअप ले सकता है?** हां: **सेटिंग → Composer Plus → बैकअप → अभी बैकअप लें**। यह उसी फ़ॉर्मैट का आर्काइव `~/.dsh/backups` में लिखता है। dsh बंद रहते पूरा `~/Desktop/dsh-backups` फ़ोल्डर (उसके `vault/` फ़ोल्डर के साथ, जिसमें dsh-backup सीक्रेट रखता है) `~/.dsh/backups` के अंदर ले जाएं (जैसा [बैकअप की सीमाओं](https://github.com/furkancak1r/dsh-composer-plus/blob/main/docs/limits/hi.md) में लिखा है): तब dsh-backup के आर्काइव भी दिखते हैं और बहाल हो सकते हैं। फिर dsh-backup हटा दें: यह पूरे dsh होम का आर्काइव बनाता है, इसलिए उसके आर्काइव में हर Composer Plus आर्काइव भी होगा। तय समय पर बैकअप के लिए **अपने-आप बैकअप** चालू करें।

**dsh अब शुरू नहीं होता। बैकअप कैसे बहाल करें?** बैकअप फ़ोल्डर `~/.dsh/backups` खोलें (यह छिपा हुआ फ़ोल्डर है: Finder में जाएँ → फ़ोल्डर पर जाएँ चुनें और `~/.dsh/backups` टाइप करें; Windows पर File Explorer के एड्रेस बार में `%USERPROFILE%\.dsh\backups` टाइप करें) और `Composer Plus Rescue.command` पर डबल-क्लिक करें (Linux: `composer-plus-rescue.sh`, Windows: `Composer Plus Rescue.cmd`)। `3) Restore a backup` चुनें, कोई एक बैकअप चुनें और `RESTORE` टाइप करें। यह dsh के बिना काम करता है।

**dsh को नए कंप्यूटर पर कैसे ले जाएं?** पुराने कंप्यूटर पर: किसी बैकअप के बगल में **बैकअप** → **दूसरे कंप्यूटर के लिए**। वह फ़ोल्डर नए कंप्यूटर पर कॉपी करें, वहां dsh इंस्टॉल करें, उसे बंद करें, कॉपी किए गए फ़ोल्डर में `Composer Plus Rescue` खोलें और बहाल करें। अपनी API कुंजियां फिर से डालें (वे पुराने कंप्यूटर पर रहती हैं)।

**क्रैश के बाद कोई चैट नहीं खुलती। क्या मैं उसे ठीक कर सकता हूं?** **सेटिंग → Composer Plus → सेशन लॉग जांच → सेशन लॉग जांचें**। खराब चैट **बैकअप से ठीक करें** से सबसे नए बैकअप से वापस आती है (उस बैकअप के बाद के संदेश चले जाते हैं)।

**dsh में कतार वाले संदेशों का क्रम कैसे बदलें?** कतार वाले संदेश पर ⠿ हैंडल खींचें, या उस पर फ़ोकस करके `↑` / `↓` दबाएं।

**कतार वाले संदेश में टाइपो कैसे ठीक करें?** कतार में संदेश पर डबल-क्लिक करें, टेक्स्ट बदलें और `Enter` दबाएं (`Esc` रद्द करता है)। संदेश कतार में अपनी जगह पर रहता है। वहीं आप उसकी इमेज और फ़ाइलें हटा भी सकते हैं या नई जोड़ भी सकते हैं।

**किसी प्रोजेक्ट के सभी अपठित बिंदु एक साथ कैसे हटाएं?** साइडबार → प्रोजेक्ट का **…** बटन → **सभी को पढ़ा हुआ मार्क करें**।

**क्या मैं लंबी चैट के किसी एक संदेश का लिंक दे सकता हूं?** हां: संदेश पर पॉइंटर ले जाएं और **🔗** पर क्लिक करें। लिंक को किसी चैट में भेजें: dsh 0.2.1 और बाद के वर्शन में उस पर क्लिक करने से चैट उसी संदेश पर खुलती है।

**मैंने गलती से एक टर्न रोलबैक कर दिया। क्या उसे वापस ला सकता हूं?** हां, रोलबैक के ठीक बाद कंपोज़र के ऊपर **फिर से करें** से: यह रोलबैक से ठीक पहले के पल से उन्हीं संदेशों के साथ नई चैट शुरू करता है, और अगर रोलबैक **चैट और फ़ाइलें** से हुआ था, तो फ़ाइलें भी वापस लाता है।

**इस फ़ाइल को किस चैट ने बदला?** दायां साइडबार → **बदलाव** → फ़ाइल का **…** → **इस फ़ाइल को बदलने वाली चैट**। किसी पंक्ति पर क्लिक करें, ताकि वह चैट उसी अनुरोध पर खुले, जिसने बदलाव किया।

**क्या मैं एक लंबी चैट के अंदर खोज सकता हूं?** हां: चैट में Mac पर `Cmd+F` (Windows और Linux पर `Ctrl+F`) दबाएं। **चैट में खोजें** हर मिलान को हाइलाइट करता है और `Enter` और `Shift+Enter` से उनके बीच जाता है।

**सिर्फ़ वे फ़ाइलें कैसे देखें, जो एक चैट ने बदलीं?** दायां साइडबार → **बदलाव** → **यह चैट**। सिर्फ़ व्हाइटस्पेस वाले बदलाव छिपाने के लिए **␣** पर क्लिक करें।

**एजेंट को `npm publish` या `git push --force` चलाने से कैसे रोकें?** **सेटिंग → Composer Plus → ब्लॉक की गई कमांड**: `npm publish` टाइप करें, **ब्लॉक** या **पहले पूछना** चुनें, फिर **जोड़ें** पर क्लिक करें। **ब्लॉक** कमांड को मना करता है और एजेंट आपसे पूछता है; **पहले पूछना** हर बार मंज़ूरी कार्ड दिखाता है। सुरक्षित फ़ाइलें एजेंट के फ़ाइल टूल को कवर करती है; ब्लॉक की गई कमांड उसकी शेल कमांड को कवर करती है।

**क्या मैं एजेंट को बता सकता हूं कि मैंने कोई टूल कॉल क्यों अस्वीकार किया?** हां, **नोट के साथ अस्वीकार करें** के साथ (डिफ़ॉल्ट रूप से चालू): मंज़ूरी कार्ड पर **नोट के साथ अस्वीकार करें…** पर क्लिक करें, कारण या उसकी जगह क्या करना है, लिखें और **अस्वीकार करें** पर क्लिक करें। एजेंट उसी टर्न में अस्वीकृति और आपका नोट पढ़ता है।

**चैट में लिखे बिना एजेंट को पासवर्ड या टोकन कैसे दूँ?** **सीक्रेट इनपुट** से (डिफ़ॉल्ट रूप से चालू): एजेंट से `request_secret` उपयोग करने को कहें, या उसके पूछने तक रुकें। टूल की पंक्ति के कार्ड में मान टाइप करें और **सेव करें** पर क्लिक करें। एजेंट को केवल उस फ़ाइल का पाथ मिलता है जिसमें मान है, और टर्न खत्म होने पर फ़ाइल हटा दी जाती है। सबएजेंट, या Damon की शुरू की गई या दी गई किसी टास्क पर काम कर रही चैट, कार्ड नहीं दिखाती: एजेंट ज़रूरी सीक्रेट अपने पैरेंट एजेंट को बताता है, जो आपसे पूछता है, या Damon को, जो आपसे पूछता है।

**पूरे संदेश या उसके किसी अंश को कैसे उद्धृत करूँ?** **जवाब में उद्धरण** अपने संदेश या AI के अंतिम जवाब के नीचे उद्धरण बटन दबाकर पूरा पाठ कर्सर की जगह डालें। किसी अंश के लिए उसे चुनकर “उद्धरण दें” दबाएँ या राइट-क्लिक करके “कॉपी करें” या “उद्धरण दें” चुनें।

**पहिया घुमाने पर ज़ूम की जगह सूची क्यों खिसकती है?** लंबी सूची में और कार्ड देखने के लिए स्क्रॉल करें। ज़ूम के लिए पृष्ठभूमि पर पहिया घुमाएँ या + और − दबाएँ।

**एजेंट को किसी फ़ाइल की सटीक पंक्तियां कैसे दिखाऊं?** दाएं साइडबार में फ़ाइल खोलें (**वर्कस्पेस फ़ाइलें**), पंक्तियां चुनें और चुने हुए हिस्से के ऊपर **उद्धरण दें** पर क्लिक करें (**फ़ाइल प्रीव्यू से उद्धरण**, डिफ़ॉल्ट रूप से चालू)। इनपुट फ़ील्ड में पाथ और पंक्ति संख्याएं (जैसे `src/login.js:2-3`) और कोड ब्लॉक के रूप में पंक्तियां आ जाती हैं; अपना सवाल उनके नीचे लिखें।

**क्या मैं एजेंट के काम करते समय, उसे रोके बिना, कुछ पूछ सकता हूं?** सवाल लिखें और इनपुट फ़ील्ड में **साइड चैट में पूछें** पर क्लिक करें (**साइड चैट**, डिफ़ॉल्ट रूप से चालू)। चैट की सिर्फ़-पढ़ने वाली कॉपी जवाब देती है, जबकि चैट काम करती रहती है। साइड चैट में **वापस लाएं** जवाब को चैट के इनपुट फ़ील्ड में डालता है।

**एजेंट को उसके डिफ़ में क्या बदलना है, यह कैसे बताऊं?** **बदलाव पैनल** में फ़ाइल का डिफ़ खोलें, किसी पंक्ति पर **+** पर क्लिक करें और नोट लिखें (**डिफ़ नोट**, डिफ़ॉल्ट रूप से चालू)। फिर **इनपुट फ़ील्ड में भेजें** पर क्लिक करें: नोट फ़ाइल, पंक्ति संख्याओं और पंक्तियों के साथ इनपुट फ़ील्ड में आ जाते हैं।

**एक चैट में ऑटो रिव्यू को एक ही टूल के बारे में बार-बार पूछने से कैसे रोकें?** मंज़ूरी कार्ड पर **इस चैट के लिए अनुमति दें** पर क्लिक करें। यह सिर्फ़ उसी चैट में उसी तय टूल पर लागू होता है, डिफ़ॉल्ट रूप से 1 घंटे के लिए; इसे हेडर की चिप से रद्द करें। समय **सेटिंग → Composer Plus → इस चैट के लिए अनुमति दें** में बदलें।

**मेरा iPhone खो गया। उसे मेरे Mac तक पहुंचने से कैसे रोकूं?** साइडबार में नीचे बाईं ओर **मोबाइल कनेक्ट** पर क्लिक करें और उस iPhone के पास **Remove** पर क्लिक करें। उसकी कुंजी तुरंत काम करना बंद कर देती है; वह सिर्फ़ नई पेयरिंग से वापस आ सकता है, जिसे आप Mac पर मंज़ूर करें।

**अपने दूसरे Mac की चैट इस Mac से कैसे जारी रखूं?** दूसरे Mac पर **सेटिंग → Composer Plus → रिमोट कंप्यूटर** और **दूसरे कंप्यूटर को यह Mac खोलने दें** चालू करें, **पेयरिंग लिंक बनाएं** पर क्लिक करें और लिंक कॉपी करें (इसे खुद को भेजें, जैसे AirDrop या नोट्स से)। इस Mac पर भी **रिमोट कंप्यूटर** चालू करें, बाएं साइडबार के पिकर में (ब्रांड नाम के नीचे, **नया सेशन** के ऊपर) **कंप्यूटर जोड़ें…** चुनें, लिंक पेस्ट करें, एक **नाम** लिखें और **कनेक्ट करें** पर क्लिक करें। फिर दूसरे Mac पर **मंज़ूर करें** पर क्लिक करें। इसके बाद पिकर में उस कंप्यूटर के नाम पर क्लिक करें: वह इस पूरी विंडो में दिखता है। वापस आने के लिए उसी जगह **यह Mac** पर क्लिक करें। इस बीच इस Mac की चैट चलती रहती हैं।

**क्या मैं Tether को Face ID से लॉक कर सकता हूं?** हां: Tether में "Settings → Privacy → Lock with Face ID" चालू करें। इसके बाद Tether खुलते समय और जब आप उस पर वापस आते हैं, तब Face ID (या पासकोड) मांगता है।

**dsh साइडबार में सिर्फ़ आज इस्तेमाल किए गए प्रोजेक्ट कैसे दिखाएं?** साइडबार → व्यू के विकल्प (स्लाइडर आइकन) → **पिछले 2 घंटों में सक्रिय**। सभी प्रोजेक्ट दिखाने के लिए इसे फिर से चुनें।

**dsh में किसी प्रोजेक्ट के फ़ोल्डर का पाथ कैसे कॉपी करें?** साइडबार में प्रोजेक्ट पर राइट-क्लिक करें → **पाथ कॉपी करें**।

**dsh साइडबार में किसी प्रोजेक्ट को सबसे ऊपर कैसे रखें?** साइडबार में प्रोजेक्ट पर राइट-क्लिक करें → **प्रोजेक्ट पिन करें**। पिन किया गया हर प्रोजेक्ट हर अनपिन किए गए प्रोजेक्ट और ग्रुप के ऊपर दिखता है (**वर्कस्पेस ट्री** में ग्रुप के अंदर पिन किया गया प्रोजेक्ट अपने ग्रुप में भी सबसे ऊपर रहता है, और सबसे ऊपर उसकी प्रति पर ग्रुप का नाम लिखा होता है)। **प्रोजेक्ट अनपिन करें** उसे उसकी जगह पर वापस रख देता है। dsh 0.2.0 और 0.2.1 में Composer Plus का मेनू खोलने के लिए राइट-क्लिक करें या Shift+F10 दबाएँ। 0.2.2 से dsh का अपना प्रोजेक्ट मेनू इस्तेमाल करें (इसे … से भी खोल सकते हैं)। **असिस्टेंट का स्थिति पैनल** चालू होने पर ऊपर की प्रति पर भी प्रोजेक्ट की बातचीत का बटन दिखता है।

**dsh साइडबार में सभी प्रोजेक्ट एक साथ कैसे छोटे करें?** व्यू के विकल्पों (स्लाइडर आइकन) के पास वाले छोटा करने के बटन पर क्लिक करें। यह तब दिखता है, जब कम से कम एक प्रोजेक्ट खुला हो।

**dsh का कोई टास्क पूरा होने या मंज़ूरी मांगने पर macOS / Windows सूचनाएं कैसे पाएं?** **बैकग्राउंड सूचनाएं** चालू रखें (डिफ़ॉल्ट) और OS की सेटिंग में DeepSeek Harness के लिए सूचनाओं की अनुमति दें।

**क्या dsh मुझसे सवाल पूछ रही चैट को खुद खोल सकता है?** हां, **निष्क्रिय होने पर इंतज़ार कर रही चैट खोलें** से (डिफ़ॉल्ट रूप से चालू): जब कोई चैट जवाब, मंज़ूरी या प्लान रिव्यू का इंतज़ार कर रही हो और आप 30 सेकंड तक dsh का उपयोग नहीं करते, तो dsh उसे खोल देता है। ऐसा टर्न पूरा करने वाली चैट जिसे आपने अभी तक नहीं पढ़ा (हरा बिंदु) भी इसी तरह, नारंगी चैट के बाद खुलती है। जब आप टाइप, स्क्रॉल या माउस हिला रहे हों, तब यह इंतज़ार करता है।

**क्या मैं सीधे अगली चैट पर जा सकता हूं जो मेरा इंतज़ार कर रही है?** हां, **अगली इंतज़ार कर रही चैट** से (डिफ़ॉल्ट रूप से चालू): `Cmd+Shift+E` (Windows और Linux पर `Ctrl+Shift+E`) दबाएं या साइडबार हेडर में संख्या वाले बटन पर क्लिक करें। सवाल पूछने वाली या मंज़ूरी का इंतज़ार करने वाली चैट पहले आती हैं, फिर वे चैट जिन्होंने ऐसा टर्न पूरा किया जिसे आपने अभी तक नहीं पढ़ा।

**क्या मैं एजेंट के विकल्पों का जवाब एक क्लिक से दे सकता हूं?** हां, **विकल्प बटन** से (डिफ़ॉल्ट रूप से चालू): जब कोई जवाब "विकल्प" सूची पर खत्म हो, तो उसके नीचे किसी बटन पर क्लिक करें। यह "Option N: …" आपके संदेश के रूप में भेजता है। एजेंट के प्रश्न कार्ड पर 1–9 दबाएं।

**क्या मैं एजेंट का स्वीकृति वाक्य बिना टाइप किए भेज सकता हूं?** हां, **स्वीकृति बटन** से (डिफ़ॉल्ट रूप से चालू): जब एजेंट को लिखित स्वीकृति चाहिए, तो वह वाक्य को `onay` ब्लॉक में लिखता है। जवाब के नीचे **स्वीकृत करें** पर क्लिक करें: वही वाक्य आपके संदेश के रूप में जाता है, ताकि ऑटो रिव्यू उसे आपकी ओर से देखे। एक जवाब में अधिकतम पाँच `onay` ब्लॉक हो सकते हैं। दो या ज़्यादा सुरक्षित वाक्य होने पर हर वाक्य एक चेकबॉक्स है और शुरू में सभी पर टिक हैं; एक क्लिक केवल टिक किए वाक्य एक संदेश में भेजता है, हर वाक्य के साथ उसकी अपनी `onay-jetonu` पंक्ति होती है। टोकन सहित पूरा संदेश अधिकतम 500 अक्षरों का है। कोई टिक न हो, चयन अमान्य हो या इस सीमा से ज़्यादा हो, तो भेजना बंद रहता है और छोटा नोट कारण बताता है। एक ही सुरक्षित ब्लॉक पुराना बटन रखता है। लाइव डिप्लॉय, लाइव डेटाबेस या SAP में लिखना, रिलीज़ या प्रकाशन, हटाना, और किसी व्यक्ति को संदेश अपना अलग ब्लॉक और बटन रखते हैं। समूह बनाने का नियम शब्द आधारित और जान-बूझकर व्यापक है, इसलिए संदिग्ध वाक्य भी अकेला रहता है। सीमा: स्थानीय ऑटो रिव्यू का टोकन पाठक इंसान द्वारा टाइप किए संदेश में केवल एक टोकन पंक्ति स्वीकार करता है; बनाए गए टोकन इंसान द्वारा टाइप किए संदेश से नहीं आते, इसलिए समीक्षक की स्वीकृति सत्यापित नहीं है और `NOT FOUND` आ सकता है।

**DeepSeek Harness का इंटरफ़ेस तुर्की, स्पेनिश, जापानी… में कैसे बदलें?** सेटिंग → Composer Plus → **ऐप्लिकेशन की भाषा**।

**अपने iPhone से dsh कैसे इस्तेमाल करें?** `tether/ios` से Tether ऐप बनाएं (Xcode), **सेटिंग → Composer Plus → मोबाइल कनेक्ट (iPhone)** चालू करें, नीचे बाईं ओर **मोबाइल कनेक्ट** पर क्लिक करें, QR कोड स्कैन करें (iPhone के कैमरा से या Tether में **Scan code** से), **Connect** पर टैप करें और **Approve** पर क्लिक करें। घर से दूर होने पर दोनों डिवाइस पर Tailscale इस्तेमाल करें।

**नया सेशन हमेशा एक ही प्रोजेक्ट में कैसे खोलें?** सेटिंग → Composer Plus → **नया सेशन के लिए डिफ़ॉल्ट वर्कस्पेस** → **नया सेशन यहाँ खोलें** → प्रोजेक्ट चुनें। किसी दूसरे प्रोजेक्ट के पास का `+` अब भी उसी प्रोजेक्ट को खोलता है।

**एक ही प्रोजेक्ट की कई सुविधाओं पर एक साथ, हर एक को उसकी अपनी ब्रांच पर, कैसे काम करें?** **हर चैट की अपनी ब्रांच** से: नई चैट की स्क्रीन पर ब्रांच बटन डिफ़ॉल्ट रूप से **नई ब्रांच** दिखाता है: पहला संदेश भेजें। हर चैट को अपनी ब्रांच और worktree फ़ोल्डर मिलता है, और अगर `.worktreeinclude` में आपकी `.env` और `node_modules` दी गई हैं, तो वे भी साथ आती हैं। चैट का हेडर बताता है कि आप किस ब्रांच पर हैं।

**क्या साइडबार किसी प्रोजेक्ट की हर ब्रांच दिखा सकता है और एजेंट के ब्रांच बनाने पर मेरी चैट ले जा सकता है?** हाँ, **वर्कस्पेस ट्री में ब्रांच** से (डिफ़ॉल्ट रूप से बंद): इसे सेटिंग → Composer Plus में चालू करें, फिर dsh में **व्यू के विकल्प** → **वर्कस्पेस ट्री** चुनें। `<project>/.worktrees/` में worktree वाली हर ब्रांच अपने प्रोजेक्ट के अंदर दिखती है। जब आप प्रोजेक्ट फ़ोल्डर के एजेंट से ब्रांच बनाकर उसमें काम करने को कहते हैं, और फ़ोल्डर में कोई अनकमिटेड बदलाव नहीं होता, तो चैट अपने-आप उस ब्रांच में चली जाती है। ब्रांच का फ़ोल्डर हटाने पर वह सूची से हट जाती है; उसकी चैट **बिना समूह** में चली जाती हैं।

**क्या मैं अपने iPhone से फ़ोटो भेज सकता हूं?** हां। Tether की किसी चैट में संदेश फ़ील्ड के पास **+** पर टैप करें → Camera, Photos (ज़्यादा से ज़्यादा 4) या Paste image। फ़ोटो आपके संदेश के अटैचमेंट के रूप में Mac की चैट में जाती हैं, इसलिए मॉडल उन्हें देखता है।

**क्या dsh मॉडल से दोबारा पूछे बिना अगली कमांड चला सकता है?** हाँ, **नियोजित चरण** से (डिफ़ॉल्ट रूप से चालू): इसे सेटिंग → Composer Plus में बंद करें। तब मॉडल अगली कमांड को शर्त के साथ योजना बना सकता है, जैसे “बिल्ड पास होने पर टेस्ट चलाओ”, और नतीजा शर्त पूरी करे तो Composer Plus नई मॉडल कॉल के बिना वह चरण चलाता है। मंज़ूरी और सैंडबॉक्स जैसे थे वैसे ही रहते हैं।

**क्या एजेंट काम के बीच में किसी ज़्यादा सक्षम मॉडल से पूछ सकता है?** हाँ, **सलाहकार मॉडल** से (डिफ़ॉल्ट रूप से बंद): इसे सेटिंग → Composer Plus में चालू करें और इसका **मॉडल** चुनें। तब एजेंट किसी कठिन निर्णय के मोड़ पर `advisor` टूल कॉल कर सकता है; आपका चुना मॉडल चैट पढ़ता है और उसी टर्न में जवाब देता है। हर चैट में उपयोग की गिनती कम होती है (डिफ़ॉल्ट 3)।

**तुर्की स्किल कहाँ से आता है, और क्या मैं इसे हटा सकता हूँ?** GitHub पर [yucezerey/turkish-anti-ai-skill](https://github.com/yucezerey/turkish-anti-ai-skill) (MIT) से। Composer Plus इसे केवल तब इंस्टॉल करता है जब **ऐप्लिकेशन की भाषा** Türkçe हो, केवल इसकी Markdown फ़ाइलें रखता है और इसकी कोई स्क्रिप्ट नहीं चलाता। इसे हटाने के लिए सेटिंग → Composer Plus में **तुर्की स्किल पैक** बंद करें: स्किल और डाउनलोड की गई कॉपी तुरंत हट जाती हैं।

**Composer Plus में बग की रिपोर्ट कैसे करें या कोई सुविधा कैसे मांगें?** सेटिंग → Composer Plus → **इश्यू रिपोर्ट करें…** (या किसी चैट का **…** मेन्यू → **Composer Plus इश्यू रिपोर्ट करें…**)। एक प्रकार चुनें, उसे अपनी भाषा में बताएं और **ड्राफ़्ट लिखें** पर क्लिक करें। अंग्रेज़ी ड्राफ़्ट जांचें, फिर **इश्यू खोलें** पर क्लिक करें।

**एजेंट उलझे हुए कोडबेस को कैसे सुधारे?** किसी चैट में `/untangle-codebase` लिखें (**कोडबेस सुलझाएं**, डिफ़ॉल्ट रूप से चालू), चाहें तो कोई हिस्सा भी, जैसे `/untangle-codebase src/api`। एजेंट पहले कॉपी किया गया कोड, छिपे जुड़ाव, बेकार रैपर, बेकार पड़ा कोड और खास मामलों की सूची बनाता है, फिर उन्हें लक्ष्य के रूप में ठीक करता है और सब-एजेंट से दोबारा जाँचता है। इसे **हर चैट की अपनी ब्रांच** वाली चैट में शुरू करें, ताकि काम अपनी ब्रांच पर रहे।

**क्या यह डेस्कटॉप ऐप के साथ काम करता है?** हां: सेटिंग → प्लगइन → **प्लगइन जोड़ें** → `dsh-composer-plus`। dsh 0.2.2-rc.5, 0.2.3-alpha.2, 0.2.3-alpha.3, 0.3.0-rc.2, 0.3.0-rc.5 और 0.4.0-alpha.1 (वेब) पर टेस्ट किया गया। डेस्कटॉप ऐप इस वर्शन पर टेस्ट नहीं किया गया।

**क्या Composer Plus मेरे प्रोजेक्ट की निर्देश फ़ाइलों की जाँच करता है?** हाँ, **निर्देश फ़ाइल जाँच** (डिफ़ॉल्ट रूप से बंद) से। इसे **सेटिंग → Composer Plus** में चालू करें और एक प्रोजेक्ट चुनें। यह रूट की `AGENTS.md`, `CLAUDE.md`, `AGENTS.local.md` और `CLAUDE.local.md` पढ़ता है और उनमें लिखी कोई कमांड नहीं चलाता। यह न मिलने वाली npm/pnpm/yarn/bun स्क्रिप्ट, कोड अंशों में न मिलने वाले सापेक्ष पथ, टूटे सापेक्ष इम्पोर्ट, 200 से ज़्यादा पंक्तियों वाली फ़ाइलें, DSH की 65,536 बाइट प्रोजेक्ट सीमा से ज़्यादा कच्चा UTF-8 कुल आकार और DSH द्वारा अनदेखी `@path` पंक्तियाँ बताता है। सीमाएं: केवल ये चार रूट फ़ाइलें पढ़ता है। सिमलिंक तभी पढ़ा जाता है जब उसका लक्ष्य परियोजना के भीतर की नियमित फ़ाइल हो; अन्य सिमलिंक और FIFO छोड़ दिए जाते हैं। केवल सापेक्ष पथ और `package.json` में घोषित स्क्रिप्ट देखता है; जिन पथ या कमांड का निर्णय नहीं हो सकता, उन्हें नहीं बताता। केवल डेस्कटॉप पर और केवल पढ़ने के लिए।

**क्या कोई नियम या निर्देश फ़ाइल खो जाने पर Composer Plus मुझे चेतावनी देता है?** हाँ, **खोए नियम की चेतावनी** (डिफ़ॉल्ट रूप से चालू) से। **सेटिंग → Composer Plus** में **खोए नियम की चेतावनी** खोलें और एक प्रोजेक्ट चुनें। यह केवल अंतिम कमिट की मौजूदा फ़ाइलों से केवल-पढ़ने के रूप में तुलना करता है और चेतावनी देता है जब HEAD की कोई `AGENTS.md` या `CLAUDE.md` फ़ाइल अब न हो, या `.claude/settings.json` या `.claude/settings.local.json` का कोई allow/ask/deny नियम गायब या कमज़ोर हो। जाँच रोकने के लिए उस पंक्ति का स्विच बंद करें; सहेजा हुआ चुनाव फिर से लोड करने पर भी रहता है। सीमाएं: पुराने कमिट और दूसरी ब्रांच नहीं जाँचे जाते; नियमों की तुलना केवल पाठ और कड़ाई से होती है; पढ़ने योग्य git इतिहास वाला न होने पर फ़ोल्डर चेतावनी की जगह नोट दिखाता है। केवल डेस्कटॉप पर।

**यदि समीक्षा पास नहीं हुई तो क्या Composer Plus मर्ज रोकता है?** हाँ, **समीक्षा लॉक** (डिफ़ॉल्ट रूप से बंद) से। इसे **सेटिंग → Composer Plus** में चालू करें। जिस चैट के काम में after_review मर्ज पंक्ति है, उसमें Host हर सीधे समीक्षक सबएजेंट रन से पहले और बाद में प्रोजेक्ट ट्री दर्ज करता है और समीक्षक का अंतिम निर्णय पढ़ता है। main में मर्ज या push तभी चलता है जब समीक्षक ने कोई फ़ाइल नहीं बदली हो और स्पष्ट निर्णय दिया हो (review-guard का कोई खोज नहीं वाला वाक्य, review-guard की खोज पंक्तियाँ, P0 से P4 तक हर स्तर की खोजों की संख्या वाली एक पंक्ति, या `Verdict: ready`)। वरना कमांड चलने से पहले अस्वीकार हो जाती है, मॉडल कारण पढ़कर अपना टर्न खत्म करता है, और दूसरा समीक्षा दौर शुरू नहीं होता। वही कमांड फिर से अनुमत करने के लिए उस पंक्ति का स्विच बंद करें। P0, P1 या P2 खोज के बाद मर्ज तभी चलता है जब उस समीक्षा के बाद किसी commit ने फ़ाइल बदली हो और प्रोजेक्ट के लिए टेस्ट गेट चालू हो; दूसरी समीक्षा ज़रूरी नहीं है। सीमाएं: यह समीक्षक के फ़ोल्डर में git को दिखने वाली फ़ाइलें ही देखता है, इसलिए git के बाहर किसी बाहरी एडिटर में बदलाव (जैसे अनदेखी फ़ाइल) कवर नहीं होता; git उपनाम, शेल वेरिएबल, दूसरा टूल या API, या टेक्स्ट पार्सर द्वारा न संभाला गया कमांड रूप उसकी कमांड टेक्स्ट जाँच को दरकिनार कर सकता है। केवल स्विच चालू रहते शुरू हुए सीधे after_review सबएजेंट रन गिने जाते हैं; दूसरी ब्रांच में मर्ज या push और किसी दूसरे प्रोग्राम से मर्ज इस लॉक से नहीं गुजरते। केवल डेस्कटॉप पर।

**क्या Composer Plus main में मर्ज से पहले मेरे प्रोजेक्ट का टेस्ट चला सकता है?** हाँ, यह हमेशा चालू रहने वाली अनिवार्य अंतर्निहित सुरक्षा है (कोई सेटिंग स्विच या बिना टेस्ट के जाने का विकल्प नहीं है)। कोई चैट या सबएजेंट `main` या `master` में मर्ज या push करे, उससे पहले Host ठीक उन्हीं फ़ाइलों वाले साफ़ वर्किंग ट्री की जांच करता है और पहचानी गई स्थानीय टेस्ट कमांड चलाता है (या यदि स्थानीय टेस्ट कमांड न हो पर GitHub Actions वर्कफ़्लो हों, तो ठीक उसी git ट्री वाले कमिट पर सफल GitHub CI रन की पुष्टि करता है)। बिना स्थानीय टेस्ट और बिना GitHub Actions वर्कफ़्लो वाला साफ़ रिपॉज़िटरी नोट के साथ पास हो जाता है। सीमाएँ: यह केवल इस कंप्यूटर पर bash और pwsh कॉल पढ़ता है, इसलिए किसी अन्य प्रोग्राम, SSH या github.com पर मर्ज नहीं देखता।

## डेवलपमेंट

स्क्रीनशॉट एक अस्थायी dsh से फिर से बनाए जाते हैं, जिसमें नकली मॉडल और बनाए गए डेमो प्रोजेक्ट (`acme-web`, `weather-cli`, `docs-site`) होते हैं, इसलिए उनमें कोई असली डेटा नहीं होता। सुविधाओं के थंबनेल `assets/features/` में जाते हैं (पैकेज के साथ आते हैं, सेटिंग में दिखते हैं); सिर्फ़ README वाली तस्वीरें `docs/images/` में जाती हैं (npm पैकेज में नहीं):

```sh
PLAYWRIGHT=/path/to/playwright node scripts/capture-screenshots.mjs /path/to/dsh/lib/bin.js
# sidebar project features (recent filter, Copy path, Collapse all): real-app test + their thumbnails
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-sidebar-projects.mjs /path/to/dsh/lib/bin.js
# recent filter + a finished chat older than 2 hours (fake model): the project stays until you open the chat
PLAYWRIGHT=/path/to/playwright node test/browser-recent-finished.mjs /path/to/dsh/lib/bin.js
PLAYWRIGHT=/path/to/playwright node test/browser-recent-tree.mjs /path/to/dsh/lib/bin.js
# Order by status (fake model + Schedule): real-app test + its thumbnail
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-status-order.mjs /path/to/dsh/lib/bin.js
# Next waiting chat and Option buttons (fake model): the sidebar button and Cmd+Shift+E open the waiting chats in order, the Keyboard shortcuts row, the option buttons and the question card keys, switch off + their thumbnails
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-agentbox-ideas.mjs /path/to/dsh/lib/bin.js
# Approve button (fake model): the prompt rule in the request, one Approve button under an onay block, a double click sends the exact sentence once, no button for a live sentence or an older answer, switch off + its thumbnail
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-approve-button.mjs /path/to/dsh/lib/bin.js
# Reject with note, Secret input, Quote in reply, Side chat and Diff notes (fake model + a test-only approval gate): the button on dsh's card, the note after the rejection in the next request, Esc; the secret card, Save, the value in no request, file or page, Decline, Stop; a right-click on a selected part of an answer → Quote → the sent message; a side question while the chat waits on a card (read-only, no queued message in it), Bring back; notes on a diff line and range → Send to composer → the sent message; switch off + their thumbnails
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-t3code-ideas.mjs /path/to/dsh/lib/bin.js
# Quote in reply's right-click menu (two throwaway dsh, fake model): no floating button; a right-click on a selected part of a message → Copy, Quote at the pointer; This Mac and the other Mac (Remote computers), light and dark, English and Turkish (Kopyala, Alıntıla); switch off + its thumbnail
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-quote-menu.mjs /path/to/dsh/lib/bin.js
# Copy buttons in the other Mac's page (Remote computers, desktop): a loopback page with the clipboard permission refused, as dsh's desktop webview does; dsh's own writeClipboard and a Copy Session as Markdown write fail without the fallback and copy with it (focus and selection kept, nothing without a click); no real dsh run, no real clipboard
PLAYWRIGHT=/path/to/playwright node test/browser-remote-copy.mjs /path/to/dsh/lib/bin.js
# Quote from file preview (fake model): lines of a code, text, Markdown and PDF file in the right sidebar → Quote → the path, the line numbers and the lines in the sent message; no button for the path header; switch off + its thumbnail
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-preview-quote.mjs /path/to/dsh/lib/bin.js
# every Settings feature row shows a loading screenshot and a ? link to its feature page row
PLAYWRIGHT=/path/to/playwright node test/browser-settings-shots.mjs /path/to/dsh/lib/bin.js
# What's new after an update: the release notes show once (also after an install through another path), Esc and Close close them; Settings → What’s new in this version opens them again
PLAYWRIGHT=/path/to/playwright node test/browser-whats-new.mjs /path/to/dsh/lib/bin.js
# README lists and feature pages on github.com, headless: each file renders, each #feature-… (the ? links) shows the start of its row and the name
PLAYWRIGHT=/path/to/playwright node test/browser-readme-anchors.mjs
# Keep composer focus (fake model + demo skill): typing goes on after a / command + its thumbnail
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-keep-focus.mjs /path/to/dsh/lib/bin.js
# Fit question card to window (fake model asks a long question at 1280 × 820): question, answers, Skip and Submit readable, height follows the window + its thumbnail
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-question-fit.mjs /path/to/dsh/lib/bin.js
# Fit chat header to window (fake model, subagent + background jobs, branch pill, grants chip): no overlap from 1280 to 320 px, wide header unchanged + its thumbnail
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-header-fit.mjs /path/to/dsh/lib/bin.js
# Running subagents in the chat header (fake model, three subagents, one done): the header shows the running count, the open list the total, off gives dsh's counter back + its thumbnail
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-subagent-running.mjs /path/to/dsh/lib/bin.js
# Mobile connect: switch on, QR popover, a fake iPhone pairs and calls dsh through the gateway, switch off + its thumbnail
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-mobile-connect.mjs /path/to/dsh/lib/bin.js
# Resume after restart (fake slow model, real quit and start): a running chat and a goal continue, a stopped chat does not
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-resume-restart.mjs /path/to/dsh/lib/bin.js
# Resume after restart with a queue (fake model, real quit and start): text, image, file, a drag and an edit come back in order
PLAYWRIGHT=/path/to/playwright node test/browser-resume-queue.mjs /path/to/dsh/lib/bin.js
# Feature ideas (fake model, made-up project): suggest, drag left, Undo, ✓ starts a new chat in plan mode, ▶ Build now one without, Plan all one for the Later list, a focus topic chip, Copy as checklist + its thumbnail
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-feature-ideas.mjs /path/to/dsh/lib/bin.js
# Export chat as Markdown (fake model, made-up project): right-click → Export as Markdown…, copy and save keep the code blocks, switch off + its thumbnail
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-export-markdown.mjs /path/to/dsh/lib/bin.js
# Content search (fake model, made-up chats): a message-only word finds its chat with the snippet, switch off + restart = titles only + its thumbnail
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-content-search.mjs /path/to/dsh/lib/bin.js
# Turn rollback + Delete chat (fake model, made-up git project): bash edit → ↶ Chat and files → files back, .git unchanged; Delete… → Trash + its thumbnails
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-turn-rollback.mjs /path/to/dsh/lib/bin.js
# Improve prompt (fake model, made-up git project): the wand sends the draft with the chat and the project, the answer replaces the draft, Cmd+Z and Undo bring it back + its thumbnail
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-prompt-improve.mjs /path/to/dsh/lib/bin.js
# Goal check (fake model, made-up project): a failing test and a verifier "not done" keep the goal open, the agent's own test run is reused, a pass closes it, a token budget blocks it + its thumbnail
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-goal-check.mjs /path/to/dsh/lib/bin.js
# Mark all as read, Copy message link, Edit queued message in place, Redo, Changes → This chat and Hide whitespace (fake model, made-up git projects) + their thumbnails
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-six-features.mjs /path/to/dsh/lib/bin.js
# Changes Tree (fake model, made-up git history): the branch map (counts, colors, arrows), a branch's commits, commit files and diffs, Merged and Waiting files, back marks the box + its thumbnail
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-changes-tree.mjs /path/to/dsh/lib/bin.js
# Branches in the workspace tree (fake model, made-up git project): a worktree becomes a project, the agent's new branch moves the chat, a deleted folder leaves the tree + its thumbnail
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-branch-tree.mjs /path/to/dsh/lib/bin.js
# Allow for this chat with a time limit (fake model that is also the Auto Review reviewer): the grant ends after 1 hour
PLAYWRIGHT=/path/to/playwright node test/browser-grant-ttl.mjs /path/to/dsh/lib/bin.js
# Next message prediction and Complete while typing (fake models): calls, Tab, Esc, model choice + their thumbnails
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-predict.mjs /path/to/dsh/lib/bin.js
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-complete.mjs /path/to/dsh/lib/bin.js
# Project search in a new chat: A–Z order, filter, Enter + its thumbnail
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-project-picker.mjs /path/to/dsh/lib/bin.js
# Queue drag-and-drop and Continue with a queued message (slow fake model)
PLAYWRIGHT=/path/to/playwright node test/browser-queue-drag.mjs /path/to/dsh/lib/bin.js
PLAYWRIGHT=/path/to/playwright node test/browser-continue-queue.mjs /path/to/dsh/lib/bin.js
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-queue-stop-send.mjs /path/to/dsh/lib/bin.js
# Edit queued message in place with images and files (slow fake model) + its thumbnail
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-queue-edit.mjs /path/to/dsh/lib/bin.js
# Task board: New task opens dsh's new chat and comes back after the first message, AI tags, live columns, Answer on the board, × with Undo, Clear all with its question (unread cards stay), Removed and Put back (kept after a restart), the switch
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-task-board.mjs /path/to/dsh/lib/bin.js
# Assistant: on by default, sidebar row under Task board, one chat in ~/Assistant (workspace-write), a reminder that runs the chat, chats_list, chat_send after its approval card, an injected chat_send rejected, no tools in other chats, automations of other chats (dsh 0.2.2+), switch off
SHOT=1 CHECK_DELAY=20 PLAYWRIGHT=/path/to/playwright node test/browser-assistant.mjs /path/to/dsh/lib/bin.js
# Subagent models in an old assistant chat: dsh's setting off, two chats, a restart with the setting on: the assistant chat gets one policy event and its subagent runs on the second model, another old chat does not
PLAYWRIGHT=/path/to/playwright node test/browser-assistant-subagent-models.mjs /path/to/dsh/lib/bin.js
# Assistant welcome card: shows above the input on the first open of the assistant chat, goes with the switch and with the first message, not in other chats
PLAYWRIGHT=/path/to/playwright node test/browser-assistant-welcome.mjs /path/to/dsh/lib/bin.js
# Assistant to-do list: the agent adds and removes items (todo_list_add, todo_list_remove), the panel at the right of the chat, the Decisions button and dialog (Done sends "Note done: …", Remove removes at once), the list after a reload, no panel or tools in other chats, the switch
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-assistant-todos.mjs /path/to/dsh/lib/bin.js
PLAYWRIGHT=/path/to/playwright node test/browser-card-stack.mjs /path/to/dsh/lib/bin.js
# Refresh in the Assistant status panel (fake model, Turkish UI): the loading state within 100 ms, the lists in less than a second, "Özet hazırlanıyor…" until the new summary, a turn without a summary, errors with Try again, keyboard, reduced motion, dark theme, the morning summary of a scheduled task opens the card (DSH_NODE runs the DeepSeek Harness app's own dsh)
PLAYWRIGHT=/path/to/playwright node test/browser-status-refresh.mjs /path/to/dsh/lib/bin.js
# Assistant callouts (fake model): the section only in the assistant chat, seven boxes with their labels and colors, the onay button under them, a closed details section (click, Enter, Space), no jump while it streams, light and dark contrast, Turkish labels, plain quotes in another chat, switch off + its thumbnail
SHOT=1 PLAYWRIGHT=/path/to/playwright node test/browser-assistant-callouts.mjs /path/to/dsh/lib/bin.js
# Assistant messages only, Show earlier messages (made-up long chats): the first message on screen stays at its place after the click (at the top, below it, a chat at its end), a new reply at the end is still followed; dsh's own Load earlier keeps its place too
PLAYWRIGHT=/path/to/playwright node test/browser-load-older.mjs /path/to/dsh/lib/bin.js
# Quote in reply speed (made-up long Assistant chat, 46 projects): a right-click on selected text shows Copy, Quote in 50 ms or less in a short and a 2000-turn chat; a small scroll and the right-clicks load no hidden older pages
PLAYWRIGHT=/path/to/playwright node test/browser-quote-menu-speed.mjs /path/to/dsh/lib/bin.js
```

```sh
npm run build:locales # after editing locales/<id>.json
npm run build:readme  # after editing docs/features.json
npm test
```

**नई सुविधाओं का नियम:** सेटिंग → Composer Plus में हर सुविधा की पंक्ति एक स्क्रीनशॉट दिखाती है। सुविधा का id `client.js` में `SHOT_OF` और `index.js` में `SHOTS` में जोड़ें, और `assets/features/<id>.webp` शिप करें (अस्थायी डेमो dsh से लिया गया, अंग्रेज़ी UI, लगभग 60 kB या कम)। सुविधा को उसी इमेज के साथ `docs/features.json` में जोड़ें और `npm run build:readme` चलाएं: यह सुविधा पेज `docs/features/<id>.md`, `README.md` और हर अनुवादित `README.<id>.md` की सुविधा सूची और `llms.txt` की सूची लिखता है। जब किसी सुविधा का स्क्रीनशॉट नहीं होता, तो `test/shots.test.mjs` विफल होता है, और `test/browser-settings-shots.mjs` असली सेटिंग पेज जांचता है। हर बदलाव की पूरी चेकलिस्ट [AGENTS.md](AGENTS.md) में है।

टेस्ट असली `client.js` को नकली React/DOM पर और असली `index.js` (Host वाला हिस्सा) को एक अस्थायी git रिपॉज़िटरी पर चलाते हैं। Tether गेटवे के टेस्ट (`test/tether-gateway.test.mjs`) एक मॉक dsh होस्ट और असली TLS गेटवे इस्तेमाल करते हैं। iPhone ऐप `tether/ios` में है (देखें [tether/README.md](tether/README.md) और [tether/AGENTS.md](tether/AGENTS.md))। हर Host रूट, उसका अनुरोध और Tether उसे कॉल कर सकता है या नहीं, यह [docs/ROUTES.md](docs/ROUTES.md) में दिया गया है। `PLAYWRIGHT=… node test/browser-history.mjs <dsh lib/bin.js>` एक अस्थायी `dsh web` पर, जिसका अपना `DSH_HOME` है, असली ब्राउज़र में इनपुट इतिहास जांचता है; किसी चल रहे `dsh web` के URL (`'<dsh web URL with ?token=…>'`) के साथ यह सिर्फ़ सुविधा चालू होने वाला चरण जांचता है।

भाषा पैक सिर्फ़ डेटा वाली JSON फ़ाइलें हैं: `locales/<id>.json`। `npm run build:locales` उन्हें एक ही क्लाइंट एंट्री में जोड़ता है (कोई अनुवाद सेवा या रनटाइम डाउनलोड नहीं)। `npm test` हर पैक में सभी कुंजियां, एक जैसे प्लेसहोल्डर और लाइन ब्रेक, और सिस्टम/ओवरराइड व्यवहार जांचता है। लोकल रूप से इंस्टॉल किए गए Playwright के साथ अलग-थलग असली ऐप की जांच के लिए:

```sh
PLAYWRIGHT=/path/to/playwright node test/browser-language.mjs /path/to/dsh/lib/bin.js
```

## License

MIT

`assets/skills/untangle-codebase/SKILL.md` [caldoai/skills](https://github.com/caldoai/skills) की `untangle-codebase` स्किल है, © 2026 Maze, MIT लाइसेंस के तहत ([इसका लाइसेंस](assets/skills/untangle-codebase/LICENSE))।

सुरक्षा तंत्र हाल के परिणामों और पंक्ति स्थानों के सीमित हैश रखता है। दोहराव का सुझाव कार्य नहीं रोकता; केवल समान कॉल के अपरिवर्तित परिणाम अस्वीकार हो सकते हैं। अज्ञात कमांड रूपों का सटीक मिलान होता है। यह कार्य पूरा होने का प्रमाण या हर अर्थगत चक्र की पहचान नहीं है।
