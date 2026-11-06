# 哥伦比娅立绘候选（本机个人用）

版权均属 **米哈游 / HoYoverse**。仅建议本机 DSH 皮肤使用，不要二次分发。

## 已采用

| 槽位 | 文件 | 来源 | 说明 |
|------|------|------|------|
| 月夜主视觉 `slot-official` | wiki 抽卡立绘 | [biligame 文件页](https://wiki.biligame.com/ys/文件:哥伦比娅抽卡立绘.png) | 官方抽卡立绘横图 |
| 少女柔光 `slot-cafe` | 米游社高清竖版 | [米游社帖](https://www.miyoushe.com/ys/article/71358627)（合集「抽卡立绘」） | 含 GENSHIN IMPACT / miHoYo 字样的竖版海报裁切 |
| 霜月冷色 `slot-coast` | 同上立绘冷色处理 | wiki 1600px 版 | 同角色、偏冷青 |

## 丢弃

- `cand_03`：千织，不是哥伦比娅
- 小图标 / wiki logo

## 换图

把新图覆盖 `assets/slot-*.jpg` 后：

```powershell
python scripts/embed_wallpapers.py
# 再重启 dsh web
```
