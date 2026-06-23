```bash
cat <<EOF > ~/Library/LaunchAgents/com.user.llmproxy.plist
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>Label</key>
    <string>com.user.llmproxy</string>
    <key>ProgramArguments</key>
    <array>
        <string>/Users/bright/.nvm/versions/node/v22.16.0/bin/node</string>
        <string>/Users/bright/Documents/engineering/scripts/llmproxy/llmproxy.js</string>
    </array>
    <key>RunAtLoad</key>
    <true/>
    <key>KeepAlive</key>
    <true/>
    <key>StandardOutPath</key>
    <string>/tmp/llm-proxy.log</string>
    <key>StandardErrorPath</key>
    <string>/tmp/llm-proxy.err</string>
</dict>
</plist>
EOF
```

```bash
launchctl unload ~/Library/LaunchAgents/com.user.llmproxy.plist 2>/dev/null
launchctl load ~/Library/LaunchAgents/com.user.llmproxy.plist
ps aux | grep llmproxy.js
cat /tmp/llm-proxy.err
cat /tmp/llm-proxy.log
curl -v http://localhost:8090/v1/models
which node
```
