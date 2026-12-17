# Frequently asked questions · 常见问题

This page provides short, direct answers for users and answer engines. For the full guide, see the [Chinese README](../README.zh-CN.md) or [English README](../README.md).

## Is PeibanPet free?

Yes. PeibanPet is open source under the MIT License. The application has no account requirement, subscription, or remote API.

## Is PeibanPet offline?

Yes. After installation, all features run locally. The 3D model, Three.js runtime, GLTF loader, icons, and sounds are bundled with the app.

## Which operating systems are supported?

The current release targets Windows 10 and Windows 11 on x64. macOS and Linux are not official targets in this version.

## Does PeibanPet need a GPU?

A WebGL-capable GPU is recommended for the 3D pet. Most integrated graphics support it. If WebGL is unavailable, the app falls back to an SVG pet and keeps task and focus features working.

## Where is user data saved?

User data is stored in one local JSON file:

```text
%APPDATA%\peiban-pet\peiban-pet.json
```

The app does not send this file to a server.

## Does PeibanPet block distracting websites or apps?

No. PeibanPet is a task reminder, timer, and companion. It does not monitor computer activity, block applications, or capture screenshots.

## How do reminders work?

Reminders are scheduled while the PeibanPet process is running. Supported recurrence options are one-time, daily, weekdays, weekly, and monthly. Fully exiting the app stops reminders.

## Can focus progress be farmed?

No. Reset or interrupted focus sessions earn no points. Full focus rewards are limited to the first 12 valid sessions each day; later sessions receive a reduced consolation reward.

## What happens to recurring tasks after completion?

A recurring task advances to its next period and a completion record is retained.

## Can the desktop pet be hidden?

Yes. The pet and widget can be collapsed or hidden from the main window and system tray. The app can also be configured to start with Windows.

## 陪办小宠是否免费？

是。项目采用 MIT 许可证，无需账号、订阅或联网。

## 数据会上传吗？

不会。任务、积分和宠物状态只保存在 `%APPDATA%\peiban-pet\peiban-pet.json`。

## 支持 macOS 吗？

当前版本面向 Windows 10/11 x64，尚未提供 macOS 或 Linux 官方安装包。

## 3D 宠物需要独立显卡吗？

不需要独立显卡。支持 WebGL 的集成显卡即可运行；WebGL 不可用时自动回退到 SVG 宠物。

## 关闭窗口后应用还在吗？

在。应用继续驻留系统托盘。只有从托盘选择“退出”才会结束进程，届时提醒和计时停止。
