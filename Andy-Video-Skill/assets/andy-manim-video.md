# andy-manim-video · 使用说明

[andy-manim-video](https://video.lovexff.vip/cases/manim/) · [JSON 示例](https://aipmandy.github.io/Andy-Video-Skill/assets/andy-manim-video.json)

## andy-manim-video 的示例命令会生成《AI 救赎》整片吗？

公开案例展示《AI 救赎》截帧。命令里的 AttentionIntro 是注意力机制的独立示例场景。具备示例文件和 Manim 环境后，可在本地低清预览该场景，整片公开播放地址仍待核实。

## 输入与预期结果

这是可离线核对的静态示例。只读取示例无需登录、上传或调用接口。

```json
{
  "input": {
    "file": "attention_mechanism.py",
    "scene": "AttentionIntro",
    "quality": "-ql"
  },
  "expected": {
    "command": "manim -ql attention_mechanism.py AttentionIntro",
    "scope": "single scene",
    "outputLocation": "Read the path reported by Manim."
  }
}
```

## 操作顺序

1. 在案例页区分作品截帧和教学代码。
2. 对照命令核对文件名、低清参数和场景名，无需执行。
3. 若已有本地环境，先检查单场景，再考虑完整编排。

## 限制与排错

只读核对命令即可。渲染需已具备 Python、Manim 与相应示例文件。输出位置以本机 Manim 提示为准。

找不到文件时先确认示例目录与场景名。如缺环境或源码，请停在说明页，不能据此报告渲染成功。

## Does the andy-manim-video command reproduce the full case video?

The case shows stills from AI Redemption. AttentionIntro is a separate attention-mechanism example. A local preview needs the example file and Manim. A public link to the full case film has not been verified.

1. Distinguish case stills from sample code.
2. Read the command and identify the file, quality flag and scene without executing it.
3. Preview one scene locally only if prerequisites are available.

Reading the example requires no installation. Actual rendering requires Python, Manim and the example file. The local renderer reports the output path.

Check the folder and scene name if the file is missing. Reading the instructions is not evidence of a successful render.

## 来源与下一步 · References

- [Manim 案例与复现步骤](https://video.lovexff.vip/cases/manim/)
- [示例命令](https://video.lovexff.vip/cases/manim/#command-manim)
