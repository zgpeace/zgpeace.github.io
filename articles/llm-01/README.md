# 大模型怎么讲出一个笑话？我用 Phi-3 追了一遍从输入到输出的过程

**zgpeace · AI 狂人日记 · 转行 AI 工程师的学习笔记 01**

我给 Phi-3 Mini 发了一条消息，请它讲个关于鸡的笑话。

> Create a funny joke about chickens.

它回了我一句。

> Why did the chicken join the band? Because it had the drumsticks!

鸡为什么加入了乐队？因为它有鼓槌。英文里的 **drumsticks** 还能指鸡小腿。这个双关，翻成中文就不太好笑了。

偏偏是这个词让我停下来想了半天。模型写到 `Because it had the` 时，怎么把前面的鸡、乐队和鼓槌联系起来？如果把这条请求交给我来排查，我能在哪一步看到它做了什么？

我正在往 AI 工程师方向转。读《Hands-On Large Language Models》第 1 章时，我给自己定了个小目标。跑通一次推理，再把输入、模型计算和输出之间的关系讲清楚。结果我还没看到笑话，先碰到了三个报错。

## 01　先把一句话变成数字

假设我正在做一个影评应用，收到一条评论。

> 画面很美，故事却很乏味。

我要是想给它打上情感标签，可以做**分类**。想从一万条评论里找出意思相近的几条，可以把每条评论转成一个向量，比较向量之间的距离。这就是**嵌入**的一种用法。想把它改写成一句短评，就可以用**生成模型**。

三个任务的第一步都要把文本转成模型能处理的数字。最容易看懂的例子是词袋模型。

把 `That is a cute dog` 和 `My cat is cute` 转成小写，按空格拆开。按词第一次出现的顺序，得到七个词。再数一数第二句话里每个词出现了几次。

![词袋模型把 My cat is cute 转成七维向量](images/fig-1-05.png)

我第一次看这个例子，最有用的一点是搞清楚了**向量里的位置代表什么**。`my` 在句子里排第一，在词表里却排第六。所以它的计数写在向量的第六个位置。

词袋有个很直观的局限。`Tom likes Jerry` 和 `Jerry likes Tom` 用的词和次数完全相同，得到的向量也相同。可谁喜欢谁，已经反过来了。

要让模型分清这两句话，得保留顺序，还得让它能结合上下文处理每个位置上的词。

## 02　一个词到底算几个 token？

现代语言模型用分词器把文本切成**词元（token）**。一个词元可以是一个词，也可以是词的一部分，甚至是标点。每个词元都有一个编号，模型根据编号查出对应的嵌入向量，再结合位置信息处理整段文本。

书里有个很好的例子。`Her vocalization was melodic` 按空格拆只有四个词，图中的分词器却把 `vocalization` 拆成了 `vocal` 和 `##ization`。这里的 `##` 表示后半段接在前一个词元后面。

![文档、句子、词和词元四种粒度的嵌入](images/fig-1-10.png)

图里的五个词元各有一个向量。想表示整个词，可以合并两个子词的向量。想搜索意思相近的句子，则可以用一个向量表示整句话。

回到那个笑话，我不能凭单词数判断 `drumsticks` 占了几个词元。**要看这次推理用的分词器。** 在第 1 章 Notebook 里加载好 `tokenizer` 后，可以加上这几行，直接看答案。

```python
text = "Because it had the drumsticks!"
ids = tokenizer.encode(text, add_special_tokens=False)
print(tokenizer.convert_ids_to_tokens(ids))
print("词元数", len(ids))
```

这段代码只检查这句英文。实际对话还会加上角色标记等内容。要估算请求占了多少上下文，就要把完整的聊天模板也算进去。

## 03　注意力到底在看什么？

先看一段翻译。英语的 `I love llamas`，翻成荷兰语是 `Ik hou van lama’s`。

早期的一种做法是用两个循环神经网络（RNN）分工。编码器依次读入三个词的向量，把整句话的信息压进最后的隐藏状态。解码器拿到这个状态，逐词生成译文。

如果原文有几百个词，译到一半时，解码器怎么找回开头的一个人名？

注意力机制提供了一种办法。编码器保留各个位置的表示，解码器每生成一个词元，就根据当前需要给这些表示分配权重，再加权汇总。

![英译荷时四个输出词元对三个输入词元的注意力分布](images/fig-1-14.png)

这张图横着读。每一行对应一个待生成的荷兰语词，颜色越深，模型在这一步越关注对应的英语词。

中间两行最有意思。`hou` 和 `van` 都在关注 `love`，因为荷兰语要用 `hou van` 来表达这个意思。等译文写到 `Ik hou van`，接下来要说喜欢什么，注意力就更多地落在了 `llamas` 上。

这叫**交叉注意力**。译文从源句里取信息。这里的颜色只说明翻译示例中的相对权重。

Transformer 还用到了**自注意力**。它让同一段序列里的不同位置互相提供信息。比如处理 `I love llamas` 时，编码器可以结合前面的 `I` 和后面的 `llamas` 来更新 `love` 的表示。随后，前馈神经网络再分别处理每个位置的向量。

## 04　BERT 填空，GPT 续写

同一句话，换一种出题方式，模型能看到的信息就变了。

**给 BERT 一道填空题。** 把 `I love llamas` 中间的词遮住，得到 `I [MASK] llamas`。BERT 可以同时看左右两边，尝试还原原词。训练时，原句中的 `love` 就是答案。这种方法叫掩码语言建模。

![BERT 用左右文预测被遮住的 love](images/fig-1-22.png)

BERT Base 堆叠了 12 层 Transformer 编码器。预训练之后，可以用标注数据把模型微调用于文本分类、命名实体识别等任务。

**给 GPT 一道续写题。** 只给它 `I love`，让它预测接下来是什么。`llamas` 可以，`music` 也可以。图中 GPT-1 用了 12 层解码器，每层都通过掩码自注意力限制信息范围。处理 `love` 时，模型可以参考 `I` 和 `love`，看不到未来的词。

![GPT-1 根据 I love 预测下一个词](images/fig-1-24.png)

这也解释了为什么大模型能接着写下去。最后一个位置的隐藏状态经过语言模型头，得到词表中每个候选词元的分数。选出一个词元，把它加入已有序列，再预测下一个。这个过程叫**自回归生成**。

这次我把 `do_sample` 设为 `False`，使用贪心解码。每一步都选当前分数最高的词元。模型可以在一句话中反复利用前面出现的线索，包括那只鸡和它加入的乐队。

## 05　为什么输入只有一句话，上下文却越来越长？

我以前把上下文长度理解成“我发给模型的文字有多长”。看完下面这张图，才意识到回答本身也在占用上下文。

![六个提示词元加两个已生成词元，生成第九个词元 domesticated](images/fig-1-27.png)

按图中的分词方式，提示词 `Tell me something about llamas.` 占六个词元，句号也算一个。模型已经写了 `Llamas are`，这时上下文长度是八。生成 `domesticated` 之后，下一步就要用到九个词元了。

在实际代码里，我会分清三个数字。

- **当前上下文长度**是这一步能用到的词元数。
- **最大上下文长度**是模型一次能处理的上下文上限。
- **max_new_tokens** 控制这次最多生成多少个新词元。我的代码里设的是 500，模型也可以提前结束。

假设一个聊天应用的上下文上限是 4,096 个词元。历史消息、当前问题和模板合起来已经用了 3,900 个，再给回答预留 500 个就超了。要保留这 500 个位置，我得先从输入里腾出至少 304 个词元。

## 06　一次推理，三个报错

我用的是 Colab 的 Python 3.13 环境，GPU 是 NVIDIA T4。书里的示例很短，真正花时间的是让模型顺利加载。

**第一个错误是分词器装不上。** 教材固定了 `transformers==4.41.2` 和 `accelerate==0.31.0`。这次解析到的 `tokenizers==0.19.1` 没有匹配当前环境的预编译包。pip 尝试从源码构建，报了 `Failed building wheel`。

我换成下面这组版本，并要求 pip 只用分词器的二进制包。安装成功，环境里原有的 Accelerate 1.16.0 也满足要求。

```python
%pip install "transformers==5.24.1" "huggingface-hub==1.33.0" "tokenizers==0.23.3" "accelerate>=1.0,<2" --only-binary=tokenizers
```

**第二个错误是下载时返回 401。** 日志里有一句 `User Access Token is expired`。Phi-3 Mini 是公开模型，我在加载模型和分词器时都加了 `token=False`，让这次请求走匿名下载。

**第三个错误是 `NameError: name 'model' is not defined`。** 报错的位置在创建 Pipeline 的那一行。往回看，模型下载失败时，给 `model` 赋值的语句就已经中断了。修复下载之后，从加载模型的单元开始顺序执行，Pipeline 就能用了。

下面是我这次跑通的核心代码。安装依赖后，在 Colab 的 GPU 运行时里执行。

```python
from transformers import AutoModelForCausalLM, AutoTokenizer, pipeline

model_id = "microsoft/Phi-3-mini-4k-instruct"
model = AutoModelForCausalLM.from_pretrained(
    model_id,
    device_map="cuda",
    dtype="auto",
    trust_remote_code=False,
    token=False,
)
tokenizer = AutoTokenizer.from_pretrained(model_id, token=False)

generator = pipeline(
    "text-generation",
    model=model,
    tokenizer=tokenizer,
    return_full_text=False,
    max_new_tokens=500,
    do_sample=False,
)
messages = [
    {"role": "user", "content": "Create a funny joke about chickens."}
]
print(generator(messages)[0]["generated_text"])
```

下载日志里，权重文件重建完成时显示 **7.64 GB**。随后权重加载进度跑到 **195/195**，最后一个生成单元用了约 **2 秒**。这两秒是模型已经加载好之后的单次运行时间。要估算用户第一次打开应用要等多久，还得把下载和加载算进去。

## 07　我想把这两秒拆开看

这次最有价值的收获，是我开始能把一个笼统的“模型跑不起来”拆成几个可以检查的问题。依赖装上了吗？模型能下载吗？权重加载完了吗？生成器收到了什么输入？

下一次，我想在同一台 GPU 上，固定提示词和生成参数，分别记录输入词元数、首个词元出现的时间和后续生成速度。这样，如果一个聊天应用让人觉得慢，我就能进一步判断，用户是在等模型开始回答，还是在等它把话说完。

至于开头那个笑话，我现在知道应该从哪里开始看了。先看 `drumsticks` 被拆成了几个词元，再看模型写到 `Because it had the` 时，给哪些候选词元打了高分。

我给自己留了一道练习。保留对话模板，把笑话的前半段接到提示词后面，只让模型预测一步。下面这段代码可以用来查看排名靠前的五个候选词元。

```python
import torch

prompt = tokenizer.apply_chat_template(
    messages, tokenize=False, add_generation_prompt=True
)
prefix = "Why did the chicken join the band? Because it had the"
ids = tokenizer.encode(
    prompt + prefix, add_special_tokens=False, return_tensors="pt"
).to(model.device)

with torch.inference_mode():
    scores = model(input_ids=ids).logits[0, -1]
for token_id in scores.topk(5).indices.tolist():
    print(repr(tokenizer.decode([token_id])))
```

我想比较两次结果。第一次保留 `chicken`，第二次把提示词和笑话里的鸡都换成一个人。其他条件保持一致，看看候选词元的排序会怎么变。这个实验还没跑，等有了结果再来记录。

---

**学习资料**　Jay Alammar、Maarten Grootendorst《Hands-On Large Language Models》第 1 章。中文版是[《图解大模型：生成式 AI 原理与实战》](https://www.dedao.cn/ebook/detail?id=bODoM61kAj9Rql84gzG5nVNZopXKY3DqZPAwJLrBmEDv2QPMOyx7a6e1dbPQj2Zd)，也可以在得到 App 搜索“图解大模型”。文中六幅配图依据中文版的图 1-5、1-10、1-14、1-22、1-24 和 1-27 重绘。

[第 1 章 Notebook（含运行输出）](https://github.com/zgpeace/Hands-On-Large-Language-Models/tree/main/chapter01) · [Colab 排错记录](https://github.com/zgpeace/Hands-On-Large-Language-Models/blob/main/chapter01/Colab%E8%BF%90%E8%A1%8C%E8%AE%B0%E5%BD%95.cn.md) · [全书章节索引](https://github.com/zgpeace/Hands-On-Large-Language-Models/blob/main/%E7%AB%A0%E8%8A%82%E7%B4%A2%E5%BC%95.cn.md)

## 一起学，动手跑一遍

如果你也在向 AI 工程师转型，欢迎给你感兴趣的仓库点个 **Star**，下次想复习或跑代码时，可以从 GitHub 的 Stars 里直接找到。

**想跟着读，选「AI 狂人日记」。** 我在这里记录学习过程，分享图解、实验和踩过的坑。

[⭐ 博客仓库 · zgpeace/zgpeace.github.io](https://github.com/zgpeace/zgpeace.github.io)

**想亲手跑，选「大语言模型实战」。** 这里有全书 12 章的 Notebook、中文导读和 Mac 环境配置。第 1 章还保留了这次 Colab 的安装日志和推理输出。

[⭐ 实战仓库 · zgpeace/Hands-On-Large-Language-Models](https://github.com/zgpeace/Hands-On-Large-Language-Models)

如果你也做了文末的实验，欢迎分享两组候选词元的排序。换掉那只鸡之后，`drumsticks` 还排在前面吗？
