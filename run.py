"""Local launcher. Use server.py (or Compose) to listen beyond loopback."""

import argparse
import shutil
import subprocess
import sys


def main() -> None:
    parser = argparse.ArgumentParser(description="在本机启动星夜游戏厅")
    parser.add_argument("port", nargs="?", type=int, default=15929, help="本机端口，默认 15929")
    port = parser.parse_args().port
    if not 1 <= port <= 65535:
        parser.error("端口应在 1 到 65535 之间。")
    if sys.version_info < (3, 11):
        parser.error("请安装 Python 3.11 或更高版本。")
    try:
        import aiohttp  # noqa: F401
    except ImportError:
        parser.error("请在项目根目录运行 python -m pip install -r requirements.txt。")
    node = shutil.which("node")
    message = "请安装 Node.js 22 或更高版本，并在新终端用 node --version 确认。"
    if not node:
        parser.error(message)
    try:
        major = subprocess.check_output([node, "-p", "process.versions.node.split('.')[0]"], timeout=8)
        if int(major) < 22:
            parser.error(message)
    except (OSError, subprocess.SubprocessError, ValueError):
        parser.error(message)

    from server import create_app, web

    try:
        web.run_app(create_app(), host="127.0.0.1", port=port, access_log=None)
    except OSError as exc:
        parser.error(f"无法监听本机 {port} 端口。可尝试 python run.py 15930。{exc}")


if __name__ == "__main__":
    main()
