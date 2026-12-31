# 微型 GPT 实验室

跟着两个英文名字，从零开始学大语言模型。在浏览器里训练一个微型 GPT、调节神经元的权重、慢放前向传播，再看参数是如何一步步调整的。

**[打开交互教程 →](https://mengxianun.github.io/microgpt-lab-cn/)**

项目计划共十课，目前发布前五课。点课程标题可以直接进入相应的实验。

| 课程 | 动手试试 |
| --- | --- |
| [01 · AI 到底是怎么学习的？](https://mengxianun.github.io/microgpt-lab-cn/#lesson-1) | 分别用 emma 和 emily 训练，比较对下一个字母的预测。还有一个中文语境演示。 |
| [02 · 一个神经元怎么算？](https://mengxianun.github.io/microgpt-lab-cn/#lesson-2) | 拖动两个权重，用同一组数字满足两个目标。 |
| [03 · 两个神经元怎样分工？](https://mengxianun.github.io/microgpt-lab-cn/#lesson-3) | 慢放异或网络，开关 ReLU，再分段数出 25 个权重。 |
| [04 · 猜了 20，怎么接近 100？](https://mengxianun.github.io/microgpt-lab-cn/#lesson-4) | 比较分组试探和梯度下降，观察学习率过大时的振荡。 |
| [05 · 模型怎么知道该调哪个参数？](https://mengxianun.github.io/microgpt-lab-cn/#lesson-5) | 慢放反向传播和参数更新，验证多条路径上的梯度如何相加或抵消。 |
| [第五课补充 · 咖啡涨一分钱，损失怎么变？](https://mengxianun.github.io/microgpt-lab-cn/#lesson-5-extra) | 在小票上试调两个单价，观察变化率如何接近偏导数，再比较四种学习率。拖动估价滑块，对比绝对误差、平方损失和半平方损失。 |

### 配套笔记

- [前五课术语速查表](https://mengxianun.github.io/microgpt-lab-cn/notes.html#terms) 收录 46 个中英文词条，支持关键词检索、分类跳转和整本打印。
- [公式图](https://mengxianun.github.io/microgpt-lab-cn/notes.html#case) 标出每个数字的含义。[训练流程对照](https://mengxianun.github.io/microgpt-lab-cn/notes.html#flow) 把小票估价和预测下一个字母放在一起讲。

后续课程计划涵盖词元与向量、注意力机制、Transformer、本地训练和聊天助手。

## 离线使用

下载 [ZIP 压缩包](https://github.com/mengxianun/microgpt-lab-cn/archive/refs/heads/main.zip)，解压后双击 `index.html` 即可。保留同目录的脚本和样式文件。也可以单独打开 `notes.html` 查词和打印。不需要安装 Python 或注册模型服务。

计算在浏览器本地执行。部分实验设置会保存在浏览器本地存储中，禁用存储也可以继续使用。没有分析脚本或外部模型调用。

## 教学实现

- `labs/learn.js` 使用原生 JavaScript 编写单层、4 个注意力头、16 维、4,192 个参数的字符模型，含因果注意力、反向传播及 Adam 更新。固定随机初始化，每组训练 60 步。生成时按分布随机抽样，结果可能重复。
- `labs/context.js` 单独演示上下文对概率的影响，使用教学假设值。
- `labs/neuron.js` 和 `labs/network.js` 演示人工设定的特征与权重。连线计数在 `site.js` 中。
- `labs/descent.js` 使用两参数回归和二分之一平方误差，便于手算。名字模型训练使用交叉熵。
- `labs/backprop.js` 实现标量反向模式自动求导，并将一次训练拆成前向计算、反向传播和参数更新三幕。第二个实验展示同一输入经过两条路径时的梯度累加。
- `labs/receipt.js` 使用同一套自动求导代码计算小票例题，用小幅改变单价的办法验证偏导数。
- `index.html` 包含中文讲解和自测，`site.css` 与 `labs/widgets.css` 负责布局和配色。

如需检查第五课的数学实现，可用 Node.js 运行 `node --test tests/backprop.test.js`。测试包含独立的数值梯度校验。浏览课程无需安装 Node.js。

## 参考资料

这是一份独立编写的中文教学项目，主要参考 Andrej Karpathy 的 [microGPT 文章](https://karpathy.github.io/2026/02/12/microgpt/) 和 [Python 实现](https://gist.github.com/karpathy/8627fe009c40f57531cb18360106ce95)。这里将实验改写为浏览器版本，用更少的训练材料帮助观察学习过程。
