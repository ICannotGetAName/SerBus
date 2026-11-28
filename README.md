# SerBus

hackaTUM · City of Munich · Happy vibes Munich。需求见 `REQUIREMENTS.md`。

消息搭乘慕尼黑的真实公共交通去找收件人,路上顺带收集城市纪念品:活动、一段历史、一个绿色角落或社区里的好故事。收件人换了位置,消息就改道去追;车晚点,消息也晚点。收件人会看到“消息在路上”的提示,正文、路线和纪念品到站后才显示。

## 目录

- `shared/tripEngine.js`:行程引擎,前后端共用的纯函数(位置、到达时间、晚点、演示时钟)。
- `Backend/`:Express + SQLite。`src/` 下分 `routes`、`controllers`、`models`、`middleware`、`services`。
- `Frontend/` 使用 React、Vite 和 Leaflet 实现 Studio V2 界面。Chat、Map、Friends 和 Profile 共用 Express API。登录页的明信片插图随前端打包。
- `fixtures/`:录制的 MVG 响应、当天活动快照 `events_muenchen.json`,以及从慕尼黑开放数据下载的城市纪念品快照 `city_munich.json`。
- `pitch/`:`serbus-film.html` 是三分钟的演示片,用浏览器直接打开(空格暂停,← → 快进快退,R 重播,F 全屏;地址后加 `?clean` 隐藏进度条)。前 52 秒是 3D 故事,中间 100 秒是 `demo_17_30.html` 里的手机演示(通过 `serbus-film-phone.html` 嵌入;`demo_17_30.html` 改动后运行 `python make_phone_embed.py` 重新生成),最后是数据来源和片尾。`film/` 里是 3D 库和慕尼黑市中心的建筑数据(© OpenStreetMap contributors),不需要联网。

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

## 演示前要做的三件事

```bash
cd Backend
npm run fetch-events   # 抓取当天活动、补坐标,并从官方详情页提取活动事实
npm run fetch-city     # 从慕尼黑开放数据下载景点、公园、市场、圣诞市场和街道名称由来
npm run seed           # 清空数据库,生成演示用户和几条在途消息
```

- `seed` 会**清空所有用户和消息**。预置消息按真实速度行驶,十几分钟后就都到站了,所以要在演示前不久运行。
- 预置用户:`anna`、`ben`、`clara`、`david`(anna 和其余三人是好友,ben 和 clara 互为好友,不用再发请求),各自带一个偏好地址(Marienplatz、Ostbahnhof、Chinesischer Turm、Pasing)。`clara` 没有 Deutschlandticket。用 `anna` 登录能看到她自己发出的在途消息;别人发给她的消息到站后才出现。
- 活动快照需当天刷新,否则可能没有可推荐的当日活动。城市数据快照变化很慢,隔几天刷新一次即可;某个数据源下载失败时保留上次的内容。

## 演示流程

1. 两个浏览器窗口分别登录两个用户(输入用户名即可,没有密码)。
2. 加好友:在 Friends 页点 **Add friend**，输入对方的用户名,发出请求;对方的 Friends 标签上会出现红色数字,进去点 Accept 后双方才成为好友。只能给好友发消息。同一页可以撤回请求、删除好友。
3. 在 Chat 点 **Write a message** 选好友写信，或直接在对话中输入。点 **Choose a route** 或纸飞机，底部弹窗会按两人的位置查询路线。切换方案可预览路径与换乘。没有 GPS 时使用 Profile 中的首选地址。
4. 打开 **Bring back a little Munich** 可选择 Events、History、Food、Nature（可多选），或选择 Surprise me。勾选 **Demo mode** 后点 **Send to…**，信件约 15 秒送达。
5. 发件人可从 Chat 的在途卡片进入 Map。点地图上的路线或信封可切换在途信件，点地点标记可查看沿途发现和来源。公交演示途中可在信封详情中手动增加 5 分钟晚点。
6. 收件人先看到沿轨道行驶的小电车和 **In transit**。到站后正文出现在原会话。点气泡即可展开路线和沿途纪念品。选路线时每个方案会标出比开车少排放多少 CO₂;信件到站后,发件人 Profile 的 **Carbon saved** 按每段真实里程累计(系数来自德国联邦环境署 2024 年数据,接口 `GET /api/users/me/eco`)。

纪念品每段路线随机设定 2–5 个抽取目标,仅匹配路线附近 600 米内的地点,优先有图片的;两个地点相距不到 200 米时随机只留一个;不足时展示实际数量。收件人移动超过 200 米时,在途消息会改道:公共交通到下一站后换路,步行、骑车和开车从当前位置转向。已收集纪念品保留,新路段继续按原主题收集,整条消息最多五件。已送达消息不再追踪。没有匹配时正常送达消息。收集开关可关闭;旧消息和旧版活动收集接口继续兼容。内容来自官方城市门户的活动快照和慕尼黑开放数据的快照,无需 AI API key。服务器运行时只读快照,不联网取数据。

纪念品采用紧凑列表:真实地点照片(有匹配时)、一行名称、一行地点或类型,右侧箭头直接打开原始官网/来源页。长介绍留在来源页。照片通过 URL 按需加载,不下载到项目;点击照片可查看来源,悬停可查看作者和许可。找不到照片或加载失败时保留文字。

在 `Backend` 运行 `npm run fetch-page-photos` 补查活动和场馆官网的主图/海报链接,同时更新 `events_muenchen.json` 和 `city_munich.json`。提取当前页面的分享图或主图,优先使用页面已提供的同图小尺寸版本,跳过徽标和通用占位图;不把共享的数据集封面当成某条街道或集市的照片。成功检查缓存 7 天,请求失败保留原数据。正常运行 `fetch-events`/`enrich-events` 也会更新活动图片。

`npm run fetch-place-photos` 用官方旅游 CSV 的图片字段、德语 Wikipedia 的对应地点及 Wikimedia Commons 补充照片。Wikipedia 匹配同时检查名称和坐标(1.5 公里内),跳过消歧义页面、地图和徽标;结果缓存 30 天。两个命令都可加 `-- --refresh` 重查,遇到限流保留已查结果。保存 `photo.url`、`sourceUrl`、作者和许可/权利来源,不保存图片文件;官网图片不自动标为自由许可。`fetch-city` 刷新地点时保留同 ID、名称和坐标的已有图片信息。旧消息也会从当前快照补充照片,但不重新抽取地点。沿线筛选和主题多样性保持优先,在此基础上优先抽取有图条目;无图地点仍可推荐。

### 每个分类的数据来源

有日期的活动来自 muenchen.de 的网页,通过 `fetch-events` 抓取。长期地点主要来自慕尼黑开放数据门户 [opendata.muenchen.de](https://opendata.muenchen.de);少量体育场馆从官方城市/运营方详情页补充。它们均由 `fetch-city` 获取并写入 `fixtures/city_munich.json`,介绍、坐标和图片不手工编写。

| 数据集 | 许可 | 用到的条数 | 归入的分类 |
| --- | --- | --- | --- |
| [旅游兴趣点](https://opendata.muenchen.de/dataset/touristische-points-of-interests-poi-muenchen)(市官方旅游门户维护) | CC0 1.0 | 175 条中的 100 条 | 博物馆、建筑、教堂、宫殿、广场、剧院及 Allianz Arena 旅游地标 → History & Culture;公园、河流、观景点 → Nature & Outdoors;美食、市场 → Food & Beverage |
| [市场](https://opendata.muenchen.de/dataset/maerkte) | dl-de/by-2-0 | 54 条中的 48 条 | Food & Beverage。每周集市和农夫市集只在营业时间内收集 |
| [圣诞市场](https://opendata.muenchen.de/dataset/weihnachtsmaerkte-muenchen) | CC BY 4.0 | 28 条 | 介绍里提到吃喝的 → Food & Beverage,其余 → Events & Activities。只在起止日期内收集 |
| [街道名称由来](https://opendata.muenchen.de/dataset/erlaeuterung_strassennamen) | dl-de/by-2-0 | 6302 条中的 521 条 | History & Culture。只用市政府写了说明的街道 |
| [Grünwalder Stadion](https://www.muenchen.de/veranstaltungen/veranstaltungsorte/gruenwalder-stadion)、[Olympia-Schwimmhalle](https://www.swm.de/baeder/olympia-schwimmhalle)、[SAP Garden](https://www.muenchen.de/veranstaltungen/veranstaltungsorte/sap-garden-muenchen-eishockey-basketball)官方详情页 | 各发布方条款,图片保留来源 | 3 条 | Grünwalder Stadion → History & Culture;游泳馆和 SAP Garden → Events & Activities。全部是长期场馆,不是今日比赛 |

条数是 2026-11-28 下载时的结果。Surprise us 从所有分类的同一批候选中选取。

体育场馆导入方式:安联球场原本就在旅游 CSV 中,现允许它作为长期文化地标进入 History & Culture,保留原始记录 ID、介绍、坐标和图片。其余三座场馆的来源入口在 `Backend/src/services/sportsVenues.js` 中登记;刷新时从官网读取标题、介绍和图片,坐标通过 MVG 按场馆名称匹配 Munich POI,优先场馆本身而非车站或售票处。请求失败保留此前数据。运行 `npm run fetch-city -- --only=poi,venues` 可只刷新旅游兴趣点和这些场馆,其它快照保持原样。四座场馆都使用 `kind: place`,不绑定赛事日期;具体比赛仍按官方活动源中的真实日期导入。界面继续使用原有四个主题与 Surprise us。

没有用到的记录:旅游兴趣点里慕尼黑以外的一日游目的地、标注为暂时关闭的地点、往年的活动、其余体育和购物等未纳入的类型;批发市场;还没开业、没有营业时间的集市;没有说明文字的街道。

已知的不足:

- 开放数据里没有餐厅。Food & Beverage 现在是市场、圣诞市场和旅游兴趣点里的几个美食地点。
- 除圣诞市场外,介绍文字是德语原文,没有翻译。
- 圣诞市场的数据集按年份发布,脚本里写的是 2026 年的图层,明年要改图层名。
- 营业时间按发送消息的时刻判断,不是按消息路过的时刻。
- 发送或改道时仅在本地按路线匹配。没有匹配时正常送达,不会为了凑数返回远离路线的地点。

如果只需给现有活动补充详情,在 `Backend` 运行 `npm run enrich-events`。它保留已有日期和坐标,从官方页面提取活动介绍、年龄、费用和报名要求,并记录字段来源与抓取时间。未确认的字段留空。新消息使用补充后的快照,旧消息已收集的活动也会显示更新后的事实介绍。规则提取目前保留官方原文语言;复杂正文的摘要和翻译可在后续接入 LLM,详见 `REQUIREMENTS.md`。

消息会一直跟着收件人:消息在途时收件人的位置变了(超过 200 米),消息会改道去新位置,在车上时要到下一站才能改。演示方法:发件人勾选 Demo mode 发出消息后,收件人立刻在 Profile 页换一个偏好地址,发件人的地图上路线随之改变,消息从当前位置继续走,约 12 秒后到达新地址。只要收件人一直在动,消息就一直追,没有次数上限。不勾 Demo mode 时消息按真实速度走,步行在地图上几乎看不出移动。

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
- 地图底图是 OpenStreetMap 瓦片，和地点照片一样需要网络。
- 实时晚点只在车辆发车前更新;发车后不再跟踪。不做错过换乘后的重新规划。
- 改道时若实时公交路线不可用,从可下车的站点步行到新位置,并标记为简化数据;不把固定的 Hbf → Ostbahnhof 录制路线当作任意地点之间的改道路线。
- 登录没有密码,输入谁的用户名就是谁,只能用于演示。
- 新消息靠每 3 秒轮询获取,不是即时推送。
