# Serbus

hackaTUM · City of Munich · Happy vibes Munich。需求见 `REQUIREMENTS.md`。

> 这是 `style-v2` 分支:界面是按 `Frontend/src/sample.html` 的风格做的(Inter 字体、白色圆角卡片、胶囊标签)。线路图风格的界面在 `main` 分支。两个分支的后端和功能相同,只有界面不同。

消息搭乘慕尼黑的真实公共交通去找收件人,路上顺带收集城市纪念品:活动、一段历史、一个绿色角落或社区里的好故事。收件人换了位置,消息就改道去追;车晚点,消息也晚点;到站后才出现在收件人那里。

## 目录

- `shared/tripEngine.js`:行程引擎,前后端共用的纯函数(位置、到达时间、晚点、演示时钟)。
- `Backend/`:Express + SQLite。`src/` 下分 `routes`、`controllers`、`models`、`middleware`、`services`。
- `Frontend/`:React + Vite + Leaflet。`src/` 下分 `pages`、`components`、`api`、`context`、`utils`。
- `fixtures/`:录制的 MVG 响应、当天活动快照 `events_muenchen.json`,以及带官方来源的城市纪念品内容 `souvenirs_munich.json`。
- `pitch/`:`serbus-pitch.html` 是按键翻页的 pitch(空格或 → 下一页,← 上一页,F 全屏,T 计时,B 播放备用录屏 `demo-backup.mp4`);`serbus-film.html` 是一分钟的概念片。用浏览器直接打开。

## 运行

需要 Node 22.13 以上(用到内置的 `node:sqlite`),不需要安装数据库。

```bash
cd Backend && npm install
cd ../Frontend && npm install
```

开发时开两个终端:

```bash
cd Backend && npm run dev      # http://localhost:5001
cd Frontend && npm run dev     # http://localhost:3000
```

演示或让别的设备访问时,只用一个地址:

```bash
cd Frontend && npm run build
cd ../Backend && npm start     # 后端同时提供前端页面
```

然后在同一网络的手机上打开 `http://<这台电脑的局域网 IP>:5001`。这样访问时手机浏览器不提供 GPS(需要 https 或 localhost),位置只能用偏好地址。

## 演示前要做的两件事

```bash
cd Backend
npm run fetch-events   # 抓取当天活动、补坐标,并从官方详情页提取活动事实
npm run seed           # 清空数据库,生成演示用户和几条在途消息
```

- `seed` 会**清空所有用户和消息**。预置消息按真实速度行驶,十几分钟后就都到站了,所以要在演示前不久运行。
- 预置用户:`anna`、`ben`、`clara`、`david`(anna 和其余三人是好友,ben 和 clara 互为好友,不用再发请求),各自带一个偏好地址(Marienplatz、Ostbahnhof、Chinesischer Turm、Pasing)。`clara` 没有 Deutschlandticket。用 `anna` 登录能看到她自己发出的在途消息;别人发给她的消息到站后才出现。
- 活动快照需当天刷新,否则可能没有可推荐的当日活动;历史、自然等长期城市纪念品不受快照日期影响。

## 演示流程

1. 两个浏览器窗口分别登录两个用户(输入用户名即可,没有密码)。
2. 加好友:在 Friends 页的 Add a friend 输入对方的用户名,发出请求;对方的 Friends 标签上会出现红色数字,进去点 Accept 后双方才成为好友。只能给好友发消息。同一页可以撤回请求、删除好友。
3. 发件人:在 Chats 页点开和对方的聊天,输入消息后点发送,聊天里会弹出路线列表(几条公交换乘方案,以及走路、骑车、开车),选一条,勾选 Demo mode → 发送。起点和终点不用选:消息从发件人所在位置出发,到收件人所在位置。位置取设备的 GPS;不允许或关闭 GPS 时用 Me 页里设置的偏好地址。
4. 发件人:在地图上看到消息移动(Map 页显示所有在途消息)。收件人此时什么都看不到。在聊天里点一下气泡,下方会展开这条消息的缩略图。
5. 发件人在消息页点 **Make it 5 min late**:列车停在原地,到达时间顺延。
6. 发送前可在 Bring back a little Munich 选择 Events & Activities、History & Culture、Food & Beverage、Nature & Outdoors(可多选),或者默认的 Surprise us,共五个选项。约 15 秒后到站,消息出现在收件人的聊天里。点开消息气泡即可看到沿途纪念品和官方来源。

纪念品每段路线最多抽选两件,仅匹配路线附近 600 米内的地点。收件人移动超过 200 米时,在途消息会改道:公共交通到下一站后换路,步行、骑车和开车从当前位置转向。已收集纪念品保留,新路段继续按原主题收集,整条消息最多六件。已送达消息不再追踪。没有匹配时正常送达消息。收集开关可关闭;旧消息和旧版活动收集接口继续兼容。内容目前来自官方城市门户活动快照和 33 条人工整理、带来源的城市发现,无需 AI API key。不是实时开放数据全量接入。

### 每个分类的数据来源

| 分类 | 实际来源与获取方式 |
| --- | --- |
| Events & Activities | [muenchen.de 今日活动](https://www.muenchen.de/veranstaltungen/event/heute)及各活动详情页,通过 `fetch-events` 抓取到 `fixtures/events_muenchen.json`;另有 Halle 2([AWM](https://www.awm-muenchen.de/vermeiden/halle-2))、EineWeltHaus([慕尼黑可持续教育门户](https://bne.muenchen.de/uebersicht-lernorte/einewelthaus.html))两条长期活动地点,人工整理在城市发现文件中。 |
| History & Culture | muenchen.de 景点介绍、[巴伐利亚宫殿管理局](https://www.schloss-nymphenburg.de/englisch/palace/index.htm)、[Villa Stuck](https://www.villastuck.de/kuenstlerhaus)、[Deutsches Museum](https://www.deutsches-museum.de/en/)和 [Blutenburg 城堡协会](https://www.blutenburg.de/internationale-jugendbibliothek-ijb)的原始介绍,人工整理为 8 条内容。 |
| Food & Beverage | München Tourismus 官方旅游门户 [munich.travel](https://www.munich.travel/en/topics/eat-drink/traditional-cafes)及各餐厅、咖啡馆、冰淇淋店的官网,人工整理为 15 个餐饮地点(含 1 个食品市场);每条保留实际来源,不是实时餐厅搜索或评分 API。 |
| Nature & Outdoors | muenchen.de 公园介绍、市政府 [Isar 修复介绍](https://stadt.muenchen.de/infos/isar.html)、München Tourismus 的 [Englischer Garten](https://www.munich.travel/en/pois/sports-leisure/english-garden)和 [Olympiapark](https://www.munich.travel/en/pois/sports-leisure/olympiapark)介绍,以及[巴伐利亚宫殿管理局的宫苑介绍](https://www.schloss-nymphenburg.de/englisch/park/index.htm),人工整理为 8 条内容。 |
| Surprise us | 从上述四类的同一批候选中选取,没有单独的数据源。 |

33 条长期城市发现保存在 `fixtures/souvenirs_munich.json`:餐饮 15 条、历史文化 8 条、自然户外 8 条、社区活动地点 2 条。每条保留原始来源 URL、来源名称及所在区域。新增 22 条的坐标通过一次性的 MVG 地点/地址搜索核对,并记录 `coordinateSource`;坐标用于沿线匹配,大型公园采用园内参考点,不等于入口或导航定位。活动场馆坐标也通过 MVG 地点搜索匹配。餐饮目前不读取实时营业状态、价格、菜单、评分或座位。旧版环保、社区主题合并到 Events & Activities;Isar 修复归入 Nature & Outdoors。

### 静态地点覆盖

餐饮包含 14 家餐厅、咖啡馆或冰淇淋店及 Viktualienmarkt 食品市场,从市中心向西、北、南、东南扩展。以下链接就是每条内容保存的来源,不是评分或排名依据。

| 餐饮地点 | 区域 | 类型 | 来源 |
| --- | --- | --- | --- |
| Hofbräuhaus am Platzl | Altstadt | 巴伐利亚餐厅 | [München Tourismus](https://www.munich.travel/en/pois/eat-drink/hofbraeuhaus) |
| Café Frischhut | Altstadt | 咖啡、传统甜点 | [München Tourismus](https://www.munich.travel/en/pois/eat-drink/cafe-frischhut-schmalznudel) |
| Viktualienmarkt | Altstadt | 食品市场、啤酒花园 | [München Tourismus](https://www.munich.travel/en/pois/urban-districts/viktualienmarkt) |
| Augustiner-Keller | Maxvorstadt / Hbf 西侧 | 餐厅、啤酒花园 | [场馆官网](https://www.augustinerkeller.de/en) |
| Café Jasmin | Maxvorstadt | 咖啡、蛋糕 | [München Tourismus](https://www.munich.travel/en/topics/eat-drink/traditional-cafes) |
| Café Ruffini | Neuhausen | 咖啡、蛋糕、葡萄酒 | [München Tourismus](https://www.munich.travel/en/topics/eat-drink/traditional-cafes) |
| Schlosscafé im Palmenhaus | Nymphenburg | 咖啡馆、餐厅 | [München Tourismus](https://www.munich.travel/en/topics/eat-drink/traditional-cafes) |
| Cantina in der Pasinger Fabrik | Pasing | 餐厅、酒吧 | [场馆官网](https://www.cantina-pasing.de/) |
| Café Münchner Freiheit | Schwabing | 咖啡、烘焙甜点 | [场馆官网](https://www.muenchner-freiheit.de/) |
| Ballabeni Lehel | Lehel | 冰淇淋 | [Lehel 分店官网](https://www.ballabeni.de/lehel.php) |
| True & 12 | Haidhausen | 手工冰淇淋 | [场馆官网](https://www.trueand12.com/) |
| Giesinger Bräu Wirtshaus | Obergiesing | 餐厅、啤酒 | [酿酒厂官网](https://giesinger-braeu.de/pages/uber-uns) |
| Gans Woanders | Untergiesing | 咖啡、简餐、文化活动 | [场馆官网](https://www.ganswoanders.de/) |
| Hofbräukeller | Haidhausen | 巴伐利亚餐厅 | [场馆官网](https://www.hofbraeukeller.de/) |
| Michaeligarten Wirtshaus | Ramersdorf-Perlach / Ostpark | 湖畔餐厅 | [场馆官网](https://www.michaeligarten.de/) |

| 分类 | 8 个地点 |
| --- | --- |
| History & Culture | Isartor、Alter Hof、Viktualienmarkt 纪念喷泉、Schloss Nymphenburg、Schloss Blutenburg、Villa Stuck、Siegestor、Deutsches Museum |
| Nature & Outdoors | Alter Botanischer Garten、Hofgarten、Isar / Reichenbachbrücke、Englischer Garten / Chinesischer Turm、Olympiapark、Schlosspark Nymphenburg、Westpark 东区、Ostpark |

这些是 MVP 的静态精选,发送或改道时仅在本地按路线匹配。不同地区的路线可能找到不同地点;未覆盖的路线仍可能没有匹配,不会为了凑数返回远离路线的地点。

如果只需给现有活动补充详情,在 `Backend` 运行 `npm run enrich-events`。它保留已有日期和坐标,从官方页面提取活动介绍、年龄、费用和报名要求,并记录字段来源与抓取时间。未确认的字段留空。新消息使用补充后的快照,旧消息已收集的活动也会显示更新后的事实介绍。规则提取目前保留官方原文语言;复杂正文的摘要和翻译可在后续接入 LLM,详见 `REQUIREMENTS.md`。

消息会一直跟着收件人:消息在途时收件人的位置变了(超过 200 米),消息会改道去新位置,在车上时要到下一站才能改。演示方法:发件人勾选 Demo mode 发出消息后,收件人立刻在 Me 页换一个偏好地址,发件人的地图上路线随之改变,消息从当前位置继续走,约 12 秒后到达新地址。只要收件人一直在动,消息就一直追,没有次数上限。不勾 Demo mode 时消息按真实速度走,步行在地图上几乎看不出移动。

两个人的位置相距不到 50 米时发不出去。两台设备在同一个地方演示时,至少一方要关掉 GPS,用偏好地址。

## 测试

```bash
cd Backend && npm test
```

包含行程引擎的单元测试和接口测试,全部使用录制数据,不访问网络。

## 数据来源和已知限制

- 公共交通路线、站点搜索、实时晚点:MVG 非官方接口(`www.mvg.de/api/bgw-pt/v3`)。是否允许这样使用还没有确认。
- MVG 返回的部分 S-Bahn 轨迹带有列车实际不走的绕行,行程引擎会切掉;仍对不上站点时用站到站的直线。
- 走路、骑车、开车的轨迹:`routing.openstreetmap.de`,速度固定为 5 / 15 / 30 km/h。
- 活动:muenchen.de 的"今日活动"页;场馆坐标通过 MVG 地点搜索按名称匹配得到,是近似位置。
- 接口不可用时:公共交通改用 `fixtures/` 里录制的 Hbf → Ostbahnhof 路线(界面上会注明),不管两人实际在哪;走路等改用直线。
- 发件人能在地图上看到路线的终点,也就是收件人的位置;消息改道时还能看到对方换到了哪里。所以加好友需要对方同意。
- 每次改道都会向 MVG 发一次路线请求。
- 界面字体从 Google Fonts 加载,没有网络时退回系统字体。
- 实时晚点只在车辆发车前更新;发车后不再跟踪。不做错过换乘后的重新规划。
- 改道时若实时公交路线不可用,从可下车的站点步行到新位置,并标记为简化数据;不把固定的 Hbf → Ostbahnhof 录制路线当作任意地点之间的改道路线。
- 登录没有密码,输入谁的用户名就是谁,只能用于演示。
- 新消息靠每 3 秒轮询获取,不是即时推送。
