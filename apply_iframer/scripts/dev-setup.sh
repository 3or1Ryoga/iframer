#!/bin/bash

# Apply iFramer Development Environment Setup Script
# This script sets up the complete development environment

set -e

echo "🚀 Apply iFramer - Development Environment Setup"
echo "================================================="

# Color codes for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${GREEN}[INFO]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARN]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Check prerequisites
check_prerequisites() {
    print_status "Checking prerequisites..."
    
    # Check Docker
    if ! command -v docker &> /dev/null; then
        print_error "Docker is not installed. Please install Docker first."
        exit 1
    fi
    
    # Check Docker Compose
    if ! command -v docker-compose &> /dev/null; then
        print_error "Docker Compose is not installed. Please install Docker Compose first."
        exit 1
    fi
    
    # Check Node.js (for local development)
    if ! command -v node &> /dev/null; then
        print_warning "Node.js is not installed. Docker environment will be used."
    else
        NODE_VERSION=$(node --version)
        print_status "Node.js version: $NODE_VERSION"
    fi
    
    print_status "Prerequisites check completed ✅"
}

# Setup environment files
setup_environment() {
    print_status "Setting up environment files..."
    
    cd "$(dirname "$0")/.."
    
    # Check if .env.local exists in frontend directory
    if [ ! -f "frontend/.env.local" ]; then
        if [ -f "frontend/.env.example" ]; then
            print_warning "Creating .env.local from .env.example"
            cp frontend/.env.example frontend/.env.local
            print_warning "Please update the values in frontend/.env.local with your actual configuration"
        else
            print_error "Neither .env.local nor .env.example found in frontend directory"
            exit 1
        fi
    else
        print_status "Environment file .env.local found ✅"
    fi
}

# Install dependencies for local development
install_dependencies() {
    print_status "Installing dependencies..."
    
    if [ -d "frontend" ]; then
        cd frontend
        
        if [ -f "package.json" ]; then
            print_status "Installing frontend dependencies..."
            npm install
            print_status "Frontend dependencies installed ✅"
        else
            print_warning "No package.json found in frontend directory"
        fi
        
        cd ..
    fi
}

# Build and start Docker containers
setup_docker() {
    print_status "Setting up Docker environment..."
    
    # Stop any existing containers
    print_status "Stopping existing containers..."
    docker-compose down 2>/dev/null || true
    
    # Build and start containers
    print_status "Building and starting containers..."
    docker-compose up -d --build
    
    # Wait for containers to be ready
    print_status "Waiting for containers to be ready..."
    sleep 10
    
    # Check container status
    if docker-compose ps | grep -q "Up"; then
        print_status "Docker containers started successfully ✅"
        
        echo ""
        echo "🌐 Application URLs:"
        echo "   Frontend: http://localhost:3000"
        echo "   Nginx Proxy: http://localhost:8080"
        echo "   Test Server: http://localhost:8081 (use 'docker-compose --profile testing up' to start)"
        echo ""
    else
        print_error "Failed to start Docker containers"
        docker-compose logs
        exit 1
    fi
}

# Create test files
create_test_files() {
    print_status "Creating test files..."
    
    # Create iframe test HTML if it doesn't exist
    if [ ! -f "scripts/test-iframe.html" ]; then
        print_status "Creating iframe test HTML..."
        cat > scripts/test-iframe.html << 'EOF'
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>iFrame Test Page</title>
    <style>
        body {
            font-family: Arial, sans-serif;
            max-width: 1200px;
            margin: 0 auto;
            padding: 20px;
            background-color: #f5f5f5;
        }
        .test-container {
            background: white;
            border-radius: 8px;
            padding: 20px;
            margin: 20px 0;
            box-shadow: 0 2px 4px rgba(0,0,0,0.1);
        }
        iframe {
            width: 100%;
            border: 2px solid #ddd;
            border-radius: 4px;
            transition: height 0.3s ease;
        }
        .controls {
            margin: 10px 0;
        }
        button {
            background: #0070f3;
            color: white;
            border: none;
            padding: 8px 16px;
            border-radius: 4px;
            cursor: pointer;
            margin: 0 5px;
        }
        button:hover {
            background: #0051cc;
        }
        .log {
            background: #f8f9fa;
            border: 1px solid #e9ecef;
            border-radius: 4px;
            padding: 10px;
            font-family: monospace;
            font-size: 12px;
            height: 150px;
            overflow-y: auto;
            margin: 10px 0;
        }
    </style>
</head>
<body>
    <h1>Apply iFramer - Test Page</h1>
    
    <div class="test-container">
        <h2>Basic iFrame Test</h2>
        <div class="controls">
            <button onclick="loadIframe()">Load iFrame</button>
            <button onclick="reloadIframe()">Reload</button>
            <button onclick="clearLog()">Clear Log</button>
        </div>
        
        <iframe id="testFrame" src="about:blank" height="400"></iframe>
        
        <div>
            <strong>Event Log:</strong>
            <div id="log" class="log"></div>
        </div>
    </div>

    <div class="test-container">
        <h2>Multiple Domain Test</h2>
        <p>Test iframe loading from different origins:</p>
        <div class="controls">
            <button onclick="loadFromLocalhost()">localhost:3000</button>
            <button onclick="loadFrom127()">127.0.0.1:3000</button>
            <button onclick="loadFromProxy()">localhost:8080</button>
        </div>
    </div>

    <script>
        const iframe = document.getElementById('testFrame');
        const log = document.getElementById('log');
        
        function addLog(message) {
            const timestamp = new Date().toLocaleTimeString();
            log.innerHTML += `[${timestamp}] ${message}\n`;
            log.scrollTop = log.scrollHeight;
        }
        
        function clearLog() {
            log.innerHTML = '';
        }
        
        function loadIframe() {
            const src = 'http://localhost:3000';
            iframe.src = src;
            addLog(`Loading iframe from: ${src}`);
        }
        
        function reloadIframe() {
            iframe.src = iframe.src;
            addLog('Reloading iframe');
        }
        
        function loadFromLocalhost() {
            iframe.src = 'http://localhost:3000';
            addLog('Loading from localhost:3000');
        }
        
        function loadFrom127() {
            iframe.src = 'http://127.0.0.1:3000';
            addLog('Loading from 127.0.0.1:3000');
        }
        
        function loadFromProxy() {
            iframe.src = 'http://localhost:8080';
            addLog('Loading from localhost:8080 (proxy)');
        }
        
        // Listen for postMessage events
        window.addEventListener('message', function(event) {
            addLog(`Message received: ${JSON.stringify(event.data)} from ${event.origin}`);
            
            // Handle height adjustment
            if (event.data.type === 'resize') {
                iframe.style.height = event.data.height + 'px';
                addLog(`Height adjusted to: ${event.data.height}px`);
            }
        });
        
        // Listen for iframe load events
        iframe.addEventListener('load', function() {
            addLog('Iframe loaded successfully');
        });
        
        iframe.addEventListener('error', function() {
            addLog('Error loading iframe');
        });
        
        // Auto-load iframe on page load
        window.addEventListener('load', function() {
            addLog('Test page loaded');
            loadIframe();
        });
    </script>
</body>
</html>
EOF
        print_status "Test HTML created ✅"
    fi
}

# Run health checks
run_health_checks() {
    print_status "Running health checks..."
    
    # Check if frontend is responding
    for i in {1..30}; do
        if curl -s http://localhost:3000 > /dev/null 2>&1; then
            print_status "Frontend health check passed ✅"
            break
        fi
        
        if [ $i -eq 30 ]; then
            print_warning "Frontend health check failed after 30 attempts"
        fi
        
        sleep 2
    done
    
    # Check nginx proxy
    if curl -s http://localhost:8080 > /dev/null 2>&1; then
        print_status "Nginx proxy health check passed ✅"
    else
        print_warning "Nginx proxy health check failed"
    fi
}

# Display final instructions
show_instructions() {
    echo ""
    echo "🎉 Development Environment Setup Complete!"
    echo "========================================"
    echo ""
    echo "📋 Next Steps:"
    echo "1. Open http://localhost:3000 to access the application"
    echo "2. Open scripts/test-iframe.html in your browser to test iframe functionality"
    echo "3. Check Docker logs: docker-compose logs -f"
    echo "4. Stop services: docker-compose down"
    echo ""
    echo "🔧 Development Commands:"
    echo "• Start development: docker-compose up -d"
    echo "• View logs: docker-compose logs -f [service]"
    echo "• Restart service: docker-compose restart [service]"
    echo "• Update containers: docker-compose up -d --build"
    echo ""
    echo "🧪 Testing:"
    echo "• Run test server: docker-compose --profile testing up test-server"
    echo "• Performance tests: npm run test:performance (if available)"
    echo ""
    echo "📁 Important Files:"
    echo "• Frontend config: frontend/.env.local"
    echo "• Docker config: docker-compose.yml"
    echo "• Nginx config: nginx/"
    echo "• Test files: scripts/"
}

# Main execution
main() {
    echo "Starting development environment setup..."
    
    check_prerequisites
    setup_environment
    install_dependencies
    create_test_files
    setup_docker
    run_health_checks
    show_instructions
    
    print_status "Setup completed successfully! 🚀"
}

# Handle script arguments
case "${1:-}" in
    --docker-only)
        setup_docker
        ;;
    --deps-only)
        install_dependencies
        ;;
    --health-check)
        run_health_checks
        ;;
    *)
        main
        ;;
esac