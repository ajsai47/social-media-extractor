#!/bin/bash
echo "📦 Installing yt-dlp..."

# Check for existing yt-dlp in PATH
if command -v yt-dlp &> /dev/null; then
    echo "✅ yt-dlp found in PATH: $(which yt-dlp)"
    exit 0
fi

# Try pip install (works with any Python 3.10+)
if python3 -c "import sys; exit(0 if sys.version_info >= (3, 10) else 1)" 2>/dev/null; then
    echo "Using pip to install yt-dlp..."
    pip3 install --quiet yt-dlp
    if command -v yt-dlp &> /dev/null; then
        echo "✅ yt-dlp installed via pip"
        exit 0
    fi
fi

# Try pipx (isolated install)
if command -v pipx &> /dev/null; then
    echo "Using pipx to install yt-dlp..."
    pipx install yt-dlp 2>/dev/null
    if command -v yt-dlp &> /dev/null; then
        echo "✅ yt-dlp installed via pipx"
        exit 0
    fi
fi

# Try brew on macOS
if command -v brew &> /dev/null; then
    echo "Using Homebrew to install yt-dlp..."
    brew install yt-dlp
    if command -v yt-dlp &> /dev/null; then
        echo "✅ yt-dlp installed via Homebrew"
        exit 0
    fi
fi

# Download standalone binary (requires Python 3.10+)
echo "Downloading standalone binary..."
curl -L https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp -o yt-dlp
chmod +x yt-dlp

# Test if it works
if ./yt-dlp --version &> /dev/null; then
    echo "✅ yt-dlp binary installed"
else
    echo "⚠️  yt-dlp binary requires Python 3.10+. Please install yt-dlp manually:"
    echo "   brew install yt-dlp    # macOS with Homebrew"
    echo "   pip3 install yt-dlp    # Python 3.10+"
    echo "   pipx install yt-dlp    # Using pipx"
    rm -f yt-dlp
    exit 1
fi
