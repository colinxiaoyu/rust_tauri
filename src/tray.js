import { TrayIcon } from '@tauri-apps/api/tray';
import { Menu } from '@tauri-apps/api/menu';
import { exit } from '@tauri-apps/plugin-process';
import { getCurrentWindow } from '@tauri-apps/api/window';

async function initTray() {
  const appWindow = getCurrentWindow();

  // 创建托盘菜单
  const menu = await Menu.new({
    items: [
      {
        id: 'show',
        text: '显示窗口',
        enabled: true,
      },
      {
        id: 'hide',
        text: '隐藏窗口',
        enabled: true,
      },
      {
        id: 'separator1',
        text: '---', // 分隔符
      },
      {
        id: 'about',
        text: '关于',
        enabled: true,
      },
      {
        id: 'separator2',
        text: '---',
      },
      {
        id: 'quit',
        text: '退出',
        enabled: true,
      },
    ],
  });

  // 创建托盘图标
  const options = {
    menu,
    menuOnLeftClick: false, // 右键点击显示菜单
    action: (event) => {
      // 左键点击托盘图标的行为
      if (event.type === 'Click') {
        appWindow.show();
        appWindow.setFocus();
      }
    },
  };

  const tray = await TrayIcon.new(options);

  // 设置托盘图标（如果有图标文件）
  // await tray.setIcon('icons/icon.png');

  // 设置托盘提示文字
  await tray.setTooltip('Tauri 应用程序');

  // 监听菜单项点击事件
  await menu.onAction((event) => {
    console.log('菜单项点击:', event);

    switch (event.id) {
      case 'show':
        appWindow.show();
        appWindow.setFocus();
        break;
      case 'hide':
        appWindow.hide();
        break;
      case 'about':
        // 显示关于对话框
        console.log('显示关于信息');
        // 可以使用 Tauri 的 dialog API 显示对话框
        break;
      case 'quit':
        // 退出应用
        exit(0);
        break;
      default:
        console.log('未处理的菜单项:', event.id);
    }
  });

  console.log('托盘初始化成功');
  return tray;
}

// 初始化托盘
initTray().catch((error) => {
  console.error('托盘初始化失败:', error);
});
