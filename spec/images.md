# Images

Image jobs are prompts for `codex exec` and its built-in image generation. They wait in the queue like any job, so they run overnight with the rest.

| Rule               | When                                                   | Then                                                                                                                                              |
| ------------------ | ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `image.worker`     | An image job is ready                                  | Only a codex worker takes it, and codex workers take nothing else                                                                                 |
| `image.pool`       | A codex worker hits a usage limit                      | The job goes back and the worker sleeps until the reset; it counts against `openai-codex`, the same pool and reserve as pi's openai-codex workers |
| `image.project`    | An image job has a project                             | Codex reads it for context and existing images in a read-only sandbox; the images never go into the repo                                          |
| `image.identity`   | The project's coding jobs wait for Git identity        | Image jobs can still run because they don't make commits                                                                                          |
| `image.storage`    | Codex makes images                                     | They stay in `images/<job>/` in the state folder                                                                                                  |
| `image.brief`      | Expand the prompt is on (the default)                  | Codex first writes a full brief from the short prompt and generates from that; the page shows the brief                                           |
| `image.reply`      | Codex replies                                          | Factory reads each image it names and the brief it used                                                                                           |
| `image.none`       | Codex makes no image                                   | The job fails with what codex said                                                                                                                |
| `image.variants`   | A prompt asks for several images with variants of each | That many of each come back, to pick from                                                                                                         |
| `image.references` | You paste images into the prompt                       | They go along as references                                                                                                                       |
| `image.again`      | You press Generate again                               | It runs once more and adds the new images to the earlier ones                                                                                     |
| `image.result`     | An image job is done                                   | It is a row in Results like any other, with its latest images small; its details open on all of them, browsable with the arrow keys               |
| `image.dismiss`    | You dismiss an image result                            | Its images are deleted                                                                                                                            |
| `image.use`        | You open an image large                                | You can download it, use it as a reference for the next prompt, or, in a project, queue a grunt job that copies it in and opens a PR              |
