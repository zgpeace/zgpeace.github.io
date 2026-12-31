# 大模型写一封邮件，为什么把 Subject 拆成了两个数字？

**zgpeace · AI 狂人日记 · 转行 AI 工程师的学习笔记 02**

上次，我让 Phi-3 讲了个关于鸡的笑话。这次，我让它写一封道歉邮件。

这次我没急着读邮件，先看了第 2 章 Notebook 里保存的生成结果。邮件的开头是三个数字。

```text
3323  →  Sub
 622  →  ject
29901 →  :
```

把这三个编号按顺序解码，得到邮件主题的开头 **Subject:**。

有意思的是，我们读到一个单词和一个冒号，模型却做了三次选择。要是我把生成上限设成 1，它甚至来不及写完第一个单词。

这件小事让我重新理解了两个几乎每天都会遇到的词。**Token 是分词器切出来的文本片段，Embedding 是模型用来表示这个片段的向量。**

## 01　25 个输入词元，20 个新词元

书里的任务是给 Sarah 写封邮件，为一场园艺事故道歉，并解释事情的经过。

> Write an email apologizing to Sarah for the tragic gardening mishap. Explain how it happened.

我在 Colab 上跑这个例子时，先碰到了两个问题。Python 3.13 装不上教材指定的 `scipy==1.10.1`，Hugging Face 又因为令牌过期返回了 401。

我保留了 Colab 里已有的兼容依赖，在加载公开模型和分词器时都传入 `token=False`，再用 `torch.float16` 把 Phi-3 Mini 加载到 T4 GPU。7.64 GB 的权重下载完成，195 项权重全部加载成功。最后的生成单元用了约 3 秒。

这次我只验证了开头的生成流程。下面的词元编号、向量形状和推荐结果，来自教材 Notebook 已保存的输出。

**在 `generate()` 返回的那串数字里，哪些才是模型刚写出来的？**

输入里有 25 个词元，包括开头的 `<s>` 和末尾的 `<|assistant|>`。生成结果里一共有 45 个编号。前 25 个是原来的输入，后 20 个才是新内容。

![分词器把文本编码成词元 ID，再把生成的 ID 解码成文字](images/fig-2-05.png)

上图中的编号只是示意。要找到这封邮件真正的开头，可以直接用输入长度切片。下面的代码接在第 2 章的 Phi-3 生成单元之后。

```python
n = input_ids.shape[1]
new_ids = generation_output[0, n:]

print(n, len(new_ids))               # 25 20
print(new_ids[:3].tolist())          # [3323, 622, 29901]
print(tokenizer.decode(new_ids, skip_special_tokens=True))
```

原始输出只写到了这里。

> Subject: My Sincere Apologies for the Gardening Mishap
>
> Dear

看到 `Dear` 就停了，我会先检查生成长度。原代码把 `max_new_tokens` 设成了 20，正好用完。这个上限按词元计算，连换行也可能占一个位置。

## 02　一个单词到底占几个 token？

词元是分词器切出来的文本片段。可以是一个词、半个词，也可以是标点或空白字符。

书里有一句很适合拿来数数的英文。

> Have the bards who preceded me left any theme unsung?

按空格数，有 10 个单词。按字符数，连空格和问号一起算，有 53 个字符。书中 GPT-3.5 和 GPT-4 的分词示例给出了 **13 个词元**。

![同一句英文有 53 个字符、10 个单词和 13 个词元](images/fig-2-03.png)

多出来的三个位置很好找。`bards` 拆成了 `b` 和 `ards`，`unsung` 拆成了 `uns` 和 `ung`，问号单独占一个位置。图中还有一个容易忽略的细节，很多空格跟在后一个词元的开头。

换个分词器，答案又会变。第 2 章拿同一段文本对照了八种分词结果。我挑了三个片段，竖线表示分界，省略了开头的空格。

- **大写单词**　BERT 的小写版把 `CAPITALIZATION` 切成 `capital | ##ization`，保留大小写的版本却切成了 8 段。
- **代码变量**　GPT-4 的示例把 `show_tokens` 切成 `show | _tokens`，Phi-3 切成 `show | _ | to | kens`。
- **数字**　同样是 `600`，GPT-4 的示例用了一个词元，Phi-3 用了三个。

对于一个聊天应用，这个差异会直接影响上下文预算。**要算一条请求有多长，我会用目标模型的分词器，连同对话模板一起编码。** 尤其是从一个模型切换到另一个模型时，最好重新数一次。

## 03　为什么一个音符变成了好几个乱码字符？

如果你把 Notebook 打开，逐个打印词元，会发现一件更奇怪的事。输入里明明有一个音符和一个汉字，输出里却出现了好几个 `�`。

![词级、子词级、字符级和字节级分词的区别](images/fig-2-06.png)

拿 `🎵` 来说，Python 把它当成一个字符。用 UTF-8 编码后，它占四个字节。

```python
note = "🎵"
print(len(note))                    # 1
print(note.encode().hex(" "))       # f0 9f 8e b5
```

如果分词器把这四个字节分到几个词元里，单独解码一个片段时，可能凑不出完整的字符。此时看到的 `�` 是替换字符。

这和 BERT 输出的 `[UNK]` 有区别。后者表示分词器用了未知词元。前者可能只是我观察输出的方式出了问题。

我会用下面这段代码做对照。先逐个解码，再把整串编号一起解码。

```python
from transformers import AutoTokenizer

gpt2 = AutoTokenizer.from_pretrained("gpt2")
ids = gpt2.encode("🎵 鸟", add_special_tokens=False)
print([repr(gpt2.decode([i])) for i in ids])
print(repr(gpt2.decode(ids)))
```

如果第二行能还原原文，说明完整序列里仍有足够的信息。这个例子也提醒我，做流式输出时，**要保留尚未组成完整字符的字节**。如果把每个词元独立解码后直接拼接，屏幕上就可能出现乱码。

## 04　编号是地址，向量才参与计算

回到邮件里的两个数字。为什么 `Sub` 是 3323，`ject` 是 622？它们相差 2701，这个差值有什么意义？

对模型来说，编号的作用是查表。**词元编号之间的距离无法衡量语义上的远近。**

![分词器的词表与模型的嵌入表通过词元 ID 对应](images/fig-2-07.png)

左边是分词器的词表，右边是模型的嵌入表。假设嵌入表叫 `E`，拿到 3323，就读取 `E[3323]`。这一行是一组训练得到的数值，也就是词元的初始嵌入向量。

这也解释了为什么模型和分词器要配套。换一份词表，同一个编号可能已经指向了另一段文字。

接下来还有一个问题。英语里的 `bank` 既能表示银行，也能表示河岸。如果查到的初始向量相同，模型怎么知道我指的是哪一个？

- They sat by the **bank** of the river.
- They went to the **bank** to deposit money.

![从静态词元嵌入到与上下文相关的表示](images/fig-2-09.png)

在 BERT 这样的双向编码器里，两个 `bank` 可以从相同的词向量出发。经过注意力层，一个位置能参考 `river`，另一个能参考 `deposit money`。这时，两个位置的表示就可以不同了。

如果换成 Phi-3，我会把线索放在 `bank` 前面。它在处理当前位置时看不到后面的词。这个区别在设计实验时很重要。

## 05　两个单词，为什么有四个向量？

第 2 章还有一个我很喜欢的例子。输入只有 `Hello world`，DeBERTa 输出的形状却是这样。

```text
torch.Size([1, 4, 384])
```

第一个数字是批次大小，最后一个是每个向量的维度。中间的 4 从哪里来？

把输入编号解码后，就能看到四个位置。

```text
[CLS]    Hello    world    [SEP]
```

分词器在首尾加入了两个特殊词元。模型为每个位置都生成一个 384 维向量。

接着，教材用另一个模型 `all-mpnet-base-v2` 编码一句影评 `Best movie ever!`，得到的形状是 `(768,)`。这次整句话只有一个向量。

**我现在会先问，接下来的任务需要比较什么？** 做命名实体识别，要知道哪个位置是人名。做影评搜索，则希望直接比较两条评论的整体含义。两种任务需要的表示粒度不同。

这里的 384 和 768 来自两个不同的模型。例如，对四个 384 维向量逐维求平均，得到的仍是一个 384 维向量。

## 06　把词换成歌曲，能不能做推荐？

读到这里，我开始理解为什么一本讲大语言模型的书，会在第二章突然拿出一份播放列表。

看这五个词 `shalt not make a machine`，中间是 `make`。我拿它去预测左右各两个词，就能得到四组训练样本。这是 Word2Vec 的 **Skip-gram** 思路。

![以 make 为中心生成上下文词对，再加入负样本](images/fig-2-14.png)

例如，`make` 和 `shalt` 是窗口里真实出现的一对。再随机抽两个词，构造 `make` 与 `aaron`、`make` 与 `taco` 这两对负样本。训练时，模型要学会给真实词对打更高的分。这就是负采样。

换成歌曲后，一张播放列表就是一段序列。歌曲 ID 扮演词的角色。经常出现在相似播放环境里的歌曲，有机会学到相近的向量。

教材的歌曲实验使用了 Word2Vec 的默认模式 **CBOW**，用周围的歌曲预测中心歌曲。它也用了负采样。代码设置了 32 维向量、窗口大小 20，每次抽取 50 个负样本。

我在保存的输出里找到一首歌。编号 2172 对应 Metallica 的《Fade To Black》。排在前面的推荐包括 Iron Maiden 的《Run To The Hills》、Rush 的《Red Barchetta》和 Van Halen 的《Unchained》。

这里有个很容易踩的坑。原代码把歌曲 ID 交给了 `iloc`，它按行位置查找。数据一旦重新排序，就可能查错歌。既然元数据已经按歌曲 ID 建好了索引，我会直接用 `loc`。

```python
# 接在 Word2Vec 训练单元之后
neighbors = model.wv.most_similar("2172", topn=5)
song_ids = [song_id for song_id, score in neighbors]
print(songs_df.loc[song_ids, ["title", "artist"]])
```

第一首推荐的相似度接近 0.998。这是两个向量的余弦相似度。用户会不会喜欢，还得拿真实的播放或收藏记录去验证。

## 07　我想带走的三个检查习惯

这章读完，我给自己留了三个问题，打算以后接入模型时都问一遍。

1. **输入到底有多长？** 打印完整请求的词元数量，别用字符数估算。
2. **输出从哪里开始？** 对这类仅解码器模型，先分清提示词和新生成的部分，再判断回答有没有被截断。
3. **这个向量代表什么？** 是一个词元、一句话，还是一首歌？先说清楚向量的来源，再解释相似度。

最开始，我只是想知道 `Subject` 为什么会变成两个数字。现在再看那封只写到 `Dear` 的邮件，我知道该先查哪里了。

下一次，我想固定输入，关闭随机采样，把生成上限依次改成 1、2、3 和 20，看看邮件是怎样一个词元一个词元写出来的。只改一个参数，也许就能把今天读到的内容串起来。

---

**学习资料**　Jay Alammar、Maarten Grootendorst《Hands-On Large Language Models》第 2 章。中文版为[《图解大模型：生成式 AI 原理与实战》](https://www.dedao.cn/ebook/detail?id=bODoM61kAj9Rql84gzG5nVNZopXKY3DqZPAwJLrBmEDv2QPMOyx7a6e1dbPQj2Zd)，可在得到 App 搜索“图解大模型”。本文配图根据中文版图 2-3、2-5、2-6、2-7、2-9 和 2-14 重绘。

[第 1 章：大模型怎么讲出一个笑话？](https://zgpeace.github.io/articles/llm-01/) · [第 2 章 Notebook 与中文导读](https://github.com/zgpeace/Hands-On-Large-Language-Models/tree/main/chapter02)

## 一起学，动手跑一遍

如果这篇笔记帮你看懂了模型输出，欢迎给下面两个仓库点个 **Star**。下次想复习原理或找代码时，可以直接从 GitHub 的收藏里打开。

- [⭐ AI 狂人日记 · zgpeace/zgpeace.github.io](https://github.com/zgpeace/zgpeace.github.io)　记录我转行 AI 工程师的学习过程、实验和排错经验。
- [⭐ 大语言模型实战 · zgpeace/Hands-On-Large-Language-Models](https://github.com/zgpeace/Hands-On-Large-Language-Models)　收录全书 12 章 Notebook、中文导读、配图与 Mac 环境配置。

你也可以拿自己的名字做个小实验。用两个不同的分词器编码，你的名字分别占了几个词元？
