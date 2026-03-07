// public/sketch.js
let ship;
let asteroids = [];
let bullets = [];
let score = 0;
let gameOver = false;
let shotsFired = 0;
let hits = 0;
let lives = 3;
let explosionParticles = [];
let explosionSound;
let shootSound;
let backgroundMusic;
let saucerSound;
let isExploding = false;
let explosionTimer = 0;
let saucer = null;
let saucerBullets = [];
let saucerShotCounter = 0;
let saucerSpawned = false;
let levelCompleted = false;
let initialAsteroids = 2;
let saucerShotDirection = 1;
let stars = [];
let showSplash = true;

const PAUSE_DURATION = 3000;
const MUSIC_VOLUME = 0.5;
const SHOOT_VOLUME = 0.3;

// Mobile support
const GAME_WIDTH = 800;
const GAME_HEIGHT = 600;
let scaleFactor = 1;
let isTouchDevice = false;
let audioUnlocked = false;

// Virtual joystick state
let joystick = {
    baseX: 0,
    baseY: 0,
    radius: 50,
    knobX: 0,
    knobY: 0,
    active: false,
    touchId: null
};

// Fire button state
let fireBtn = {
    x: 0,
    y: 0,
    radius: 40,
    active: false,
    touchId: null,
    holdTimer: 0
};

let keys = {
    left: false,
    right: false,
    up: false,
    space: false
};
let spaceHeld = false;
let spaceHoldTimer = 0;
const FIRE_RATE = 150;

function preload() {
    explosionSound = loadSound('explosion.mp3');
    shootSound = loadSound('shoot.mp3');
    backgroundMusic = loadSound('background.mp3');
    saucerSound = loadSound('saucer.mp3');
}

function setup() {
    isTouchDevice = ('ontouchstart' in window || navigator.maxTouchPoints > 0);

    if (isTouchDevice) {
        scaleFactor = min(windowWidth / GAME_WIDTH, windowHeight / GAME_HEIGHT);
        createCanvas(windowWidth, windowHeight);
    } else {
        createCanvas(GAME_WIDTH, GAME_HEIGHT);
    }

    updateControlPositions();

    for (let i = 0; i < 50; i++) {
        stars.push({
            x: random(GAME_WIDTH),
            y: random(GAME_HEIGHT),
            size: random(1, 3)
        });
    }
    lives = 3;
    score = 0;
    shotsFired = 0;
    hits = 0;
    showSplash = true;
}

function updateControlPositions() {
    if (!isTouchDevice) return;
    let margin = 30;
    joystick.baseX = margin + joystick.radius + 20;
    joystick.baseY = height - margin - joystick.radius - 20;
    joystick.knobX = joystick.baseX;
    joystick.knobY = joystick.baseY;

    fireBtn.x = width - margin - fireBtn.radius - 20;
    fireBtn.y = height - margin - fireBtn.radius - 20;
}

function windowResized() {
    if (!isTouchDevice) return;
    scaleFactor = min(windowWidth / GAME_WIDTH, windowHeight / GAME_HEIGHT);
    resizeCanvas(windowWidth, windowHeight);
    updateControlPositions();
}

function screenToGame(sx, sy) {
    let offsetX = (width - GAME_WIDTH * scaleFactor) / 2;
    let offsetY = (height - GAME_HEIGHT * scaleFactor) / 2;
    return { x: (sx - offsetX) / scaleFactor, y: (sy - offsetY) / scaleFactor };
}

function unlockAudio() {
    if (audioUnlocked) return;
    if (typeof getAudioContext === 'function') {
        getAudioContext().resume();
    }
    audioUnlocked = true;
}

function resetGame() {
    ship = {
        x: GAME_WIDTH/2,
        y: GAME_HEIGHT/2,
        angle: 0,
        speed: 0,
        maxSpeed: 5
    };
    asteroids = [];
    bullets = [];
    gameOver = false;
    explosionParticles = [];
    isExploding = false;
    explosionTimer = 0;
    saucer = null;
    saucerBullets = [];
    saucerShotCounter = 0;
    saucerSpawned = false;
    levelCompleted = false;
    saucerShotDirection = 1;

    try {
        backgroundMusic.loop();
        backgroundMusic.setVolume(MUSIC_VOLUME);
        shootSound.setVolume(SHOOT_VOLUME);
        saucerSound.stop();
    } catch (e) {
        // Audio may not be ready yet on iOS
    }

    for (let i = 0; i < initialAsteroids; i++) {
        asteroids.push(createAsteroid('large'));
    }
}

function draw() {
    background(0);

    if (isTouchDevice) {
        push();
        let offsetX = (width - GAME_WIDTH * scaleFactor) / 2;
        let offsetY = (height - GAME_HEIGHT * scaleFactor) / 2;
        translate(offsetX, offsetY);
        scale(scaleFactor);
    }

    fill(255);
    noStroke();
    stars.forEach(star => {
        circle(star.x, star.y, star.size);
    });

    if (showSplash) {
        drawSplash();
    } else if (!gameOver && !levelCompleted) {
        if (isExploding) {
            updateExplosion();
            drawExplosion();
            explosionTimer += deltaTime;
            if (explosionTimer >= PAUSE_DURATION) {
                isExploding = false;
                explosionTimer = 0;
                explosionParticles = [];
                ship.speed = 0;
                checkWinCondition();
            }
        } else {
            updateGame();
            drawGame();
        }
    } else if (gameOver) {
        drawGameOver();
        backgroundMusic.stop();
    } else if (levelCompleted) {
        drawLevelCompleted();
        backgroundMusic.stop();
    }

    if (isTouchDevice) {
        pop();
        drawTouchControls();
    }
}

function updateGame() {
    if (keys.left) ship.angle -= 0.1;
    if (keys.right) ship.angle += 0.1;

    if (keys.up) {
        ship.speed = min(ship.speed + 0.2, ship.maxSpeed);
    } else {
        ship.speed = max(ship.speed - 0.1, 0);
    }

    if (spaceHeld) {
        spaceHoldTimer += deltaTime;
        if (spaceHoldTimer >= FIRE_RATE) {
            spaceHoldTimer = 0;
            keys.space = true;
        }
    }

    if (fireBtn.active) {
        fireBtn.holdTimer += deltaTime;
        if (fireBtn.holdTimer >= FIRE_RATE) {
            fireBtn.holdTimer = 0;
            keys.space = true;
        }
    } else {
        fireBtn.holdTimer = 0;
    }

    if (keys.space) {
        let firingAngle = ship.angle - PI / 2;
        let noseX = ship.x + cos(firingAngle) * 15;
        let noseY = ship.y + sin(firingAngle) * 15;

        bullets.push({
            x: noseX,
            y: noseY,
            dx: cos(firingAngle) * 7,
            dy: sin(firingAngle) * 7
        });
        shotsFired++;
        shootSound.play();
        keys.space = false;
    }

    let thrustAngle = ship.angle - PI / 2;
    ship.x += cos(thrustAngle) * ship.speed;
    ship.y += sin(thrustAngle) * ship.speed;

    ship.x = (ship.x + GAME_WIDTH) % GAME_WIDTH;
    ship.y = (ship.y + GAME_HEIGHT) % GAME_HEIGHT;

    if (asteroids.length === 2 && !saucerSpawned && saucer === null) {
        saucer = {
            x: 0,
            y: GAME_HEIGHT/8,
            dx: 3,
            dy: 1,
            shootTimer: 0,
            direction: 1
        };
        saucerShotCounter = 0;
        saucerSpawned = true;
        saucerSound.loop();
    }

    if (saucer) {
        saucer.x += saucer.dx;
        saucer.y += saucer.dy * saucer.direction;
        saucer.shootTimer += deltaTime;
        saucerShotCounter += deltaTime;

        if (saucer.y > GAME_HEIGHT/4) {
            saucer.y = GAME_HEIGHT/4;
            saucer.direction = -1;
        } else if (saucer.y < 0) {
            saucer.y = 0;
            saucer.direction = 1;
        }

        if (saucer.x > GAME_WIDTH) {
            saucer.x = 0;
        }

        let baseInterval = map(saucerShotCounter, 0, 30000, 2000, 500);
        if (saucer.shootTimer > random(baseInterval, baseInterval + 500)) {
            let shootAngle = saucerShotDirection > 0 ? PI/4 : 3*PI/4;
            saucerBullets.push({
                x: saucer.x,
                y: saucer.y,
                dx: cos(shootAngle) * 5,
                dy: sin(shootAngle) * 5
            });
            saucerShotDirection *= -1;
            saucer.shootTimer = 0;
        }
    }

    for (let i = asteroids.length - 1; i >= 0; i--) {
        let a = asteroids[i];
        a.x += a.dx;
        a.y += a.dy;

        a.x = (a.x + GAME_WIDTH) % GAME_WIDTH;
        a.y = (a.y + GAME_HEIGHT) % GAME_HEIGHT;

        if (dist(ship.x, ship.y, a.x, a.y) < a.size + 10) {
            lives--;
            asteroids.splice(i, 1);
            triggerShipExplosion();
            ship.x = GAME_WIDTH/2;
            ship.y = GAME_HEIGHT/2;
            if (lives <= 0) {
                gameOver = true;
            }
            break;
        }

        for (let j = bullets.length - 1; j >= 0; j--) {
            let b = bullets[j];
            if (dist(b.x, b.y, a.x, a.y) < a.size) {
                let asteroidSize = a.sizeType;
                asteroids.splice(i, 1);
                bullets.splice(j, 1);
                score += asteroidSize === 'large' ? 20 : asteroidSize === 'medium' ? 50 : 100;
                hits++;

                if (asteroidSize === 'large') {
                    asteroids.push(createAsteroid('medium', a.x, a.y));
                    asteroids.push(createAsteroid('small', a.x, a.y));
                    asteroids.push(createAsteroid('small', a.x, a.y));
                } else if (asteroidSize === 'medium') {
                    asteroids.push(createAsteroid('small', a.x, a.y));
                }
                checkWinCondition();
                break;
            }
        }
    }

    if (saucer) {
        for (let j = bullets.length - 1; j >= 0; j--) {
            let b = bullets[j];
            if (dist(b.x, b.y, saucer.x, saucer.y) < 15) {
                score += 100;
                triggerSaucerExplosion(saucer.x, saucer.y);
                saucer = null;
                saucerSound.stop();
                bullets.splice(j, 1);
                checkWinCondition();
                break;
            }
        }
    }

    for (let i = bullets.length - 1; i >= 0; i--) {
        let b = bullets[i];
        b.x += b.dx;
        b.y += b.dy;

        if (b.x < 0 || b.x > GAME_WIDTH || b.y < 0 || b.y > GAME_HEIGHT) {
            bullets.splice(i, 1);
        }
    }

    for (let i = saucerBullets.length - 1; i >= 0; i--) {
        let b = saucerBullets[i];
        b.x += b.dx;
        b.y += b.dy;

        if (dist(ship.x, ship.y, b.x, b.y) < 15) {
            lives--;
            saucerBullets.splice(i, 1);
            triggerShipExplosion();
            ship.x = GAME_WIDTH/2;
            ship.y = GAME_HEIGHT/2;
            if (lives <= 0) {
                gameOver = true;
            }
            break;
        }

        if (b.x < 0 || b.x > GAME_WIDTH || b.y < 0 || b.y > GAME_HEIGHT) {
            saucerBullets.splice(i, 1);
            checkWinCondition();
        }
    }
}

function checkWinCondition() {
    if (asteroids.length === 0 && saucer === null && saucerBullets.length === 0) {
        levelCompleted = true;
    }
}

function triggerShipExplosion() {
    isExploding = true;
    explosionTimer = 0;
    explosionSound.play();
    for (let i = 0; i < 20; i++) {
        explosionParticles.push({
            x: ship.x,
            y: ship.y,
            vx: random(-2, 2),
            vy: random(-2, 2),
            size: random(2, 5),
            life: 60
        });
    }
}

function triggerSaucerExplosion(x, y) {
    explosionSound.play();
    for (let i = 0; i < 20; i++) {
        explosionParticles.push({
            x: x,
            y: y,
            vx: random(-2, 2),
            vy: random(-2, 2),
            size: random(2, 5),
            life: 60
        });
    }
}

function updateExplosion() {
    for (let i = explosionParticles.length - 1; i >= 0; i--) {
        let p = explosionParticles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.life--;
        if (p.life <= 0) explosionParticles.splice(i, 1);
    }
}

function drawGame() {
    push();
    translate(ship.x, ship.y);
    rotate(ship.angle);
    fill(255);
    triangle(-10, 10, 0, -15, 10, 10);
    pop();

    asteroids.forEach(a => {
        push();
        translate(a.x, a.y);
        let sf = a.sizeType === 'large' ? 1.5 : a.sizeType === 'medium' ? 1.0 : 0.5;
        scale(sf);

        stroke(255);
        strokeWeight(1);
        fill(0);
        beginShape();
        vertex(25, -5);
        vertex(15, 20);
        vertex(0, 30);
        vertex(-20, 25);
        vertex(-30, 10);
        vertex(-25, -15);
        vertex(-10, -25);
        vertex(10, -20);
        vertex(20, -10);
        endShape(CLOSE);
        pop();
    });

    fill(255);
    noStroke();
    bullets.forEach(b => circle(b.x, b.y, 5));

    if (saucer) {
        push();
        translate(saucer.x, saucer.y);
        fill(0);
        beginShape();
        vertex(-22, 2);
        bezierVertex(-17, 7, -7, 7, 0, 2);
        bezierVertex(7, 7, 17, 7, 22, 2);
        bezierVertex(17, -3, 7, -3, 0, 2);
        bezierVertex(-7, -3, -17, -3, -22, 2);
        endShape(CLOSE);
        fill(255);
        beginShape();
        vertex(-20, 0);
        bezierVertex(-15, 5, -5, 5, 0, 0);
        bezierVertex(5, 5, 15, 5, 20, 0);
        bezierVertex(15, -5, 5, -5, 0, 0);
        bezierVertex(-5, -5, -15, -5, -20, 0);
        endShape(CLOSE);
        fill(150, 150, 150);
        ellipse(0, -5, 10, 10);
        pop();
    }

    fill(255, 0, 0);
    saucerBullets.forEach(b => circle(b.x, b.y, 5));

    fill(255);
    textSize(20);
    textAlign(LEFT, BASELINE);
    text(`Score: ${score}`, 10, 30);
    text(`Lives: ${lives}`, 10, 50);
}

function drawExplosion() {
    fill(255, 150, 0);
    explosionParticles.forEach(p => circle(p.x, p.y, p.size));
}

function drawGameOver() {
    textSize(40);
    fill(255);
    textAlign(CENTER, CENTER);

    let accuracy = shotsFired > 0 ? (hits / shotsFired * 100).toFixed(2) : 0;
    let gameOverText = `Game Over\nScore: ${score}\nShots Fired: ${shotsFired}\nHits: ${hits}\nAccuracy: ${accuracy}%`;
    text(gameOverText, GAME_WIDTH/2, GAME_HEIGHT/2 - 50);

    fill(100);
    rectMode(CENTER);
    rect(GAME_WIDTH/2, GAME_HEIGHT/2 + 100, 200, 50);
    fill(255);
    textSize(20);
    text("Restart", GAME_WIDTH/2, GAME_HEIGHT/2 + 105);
}

function drawLevelCompleted() {
    textSize(60);
    textAlign(CENTER, CENTER);
    fill(255, 0, 0);
    text("Level Completed!", GAME_WIDTH/2 + 2, GAME_HEIGHT/2 - 32);
    fill(0, 255, 0);
    text("Level Completed!", GAME_WIDTH/2 - 2, GAME_HEIGHT/2 - 32);
    fill(0, 0, 255);
    text("Level Completed!", GAME_WIDTH/2, GAME_HEIGHT/2 - 30 + 2);
    fill(255, 255, 0);
    text("Level Completed!", GAME_WIDTH/2, GAME_HEIGHT/2 - 30);

    textSize(20);
    fill(255);
    if (isTouchDevice) {
        text("Tap to Continue", GAME_WIDTH/2, GAME_HEIGHT/2 + 20);
    } else {
        text("Press the Enter Key to Continue", GAME_WIDTH/2, GAME_HEIGHT/2 + 20);
    }
}

function drawSplash() {
    textAlign(CENTER, CENTER);

    fill(255, 255, 0);
    textSize(50);
    text("ASTEROIDS", GAME_WIDTH/2, GAME_HEIGHT/4);

    fill(255);
    textSize(22);
    text("Controls", GAME_WIDTH/2, GAME_HEIGHT/2 - 60);

    textSize(18);
    if (isTouchDevice) {
        text("Joystick  —  Rotate & Thrust", GAME_WIDTH/2, GAME_HEIGHT/2 - 10);
        text("Fire Button  —  Shoot", GAME_WIDTH/2, GAME_HEIGHT/2 + 20);
    } else {
        text("Arrow Up  —  Thrust", GAME_WIDTH/2, GAME_HEIGHT/2 - 20);
        text("Arrow Left / Right  —  Rotate", GAME_WIDTH/2, GAME_HEIGHT/2 + 10);
        text("Space Bar  —  Fire", GAME_WIDTH/2, GAME_HEIGHT/2 + 40);
    }

    if (frameCount % 60 < 40) {
        fill(0, 255, 0);
        textSize(22);
        if (isTouchDevice) {
            text("Tap to Start", GAME_WIDTH/2, GAME_HEIGHT/2 + 120);
        } else {
            text("Press SPACE to Start", GAME_WIDTH/2, GAME_HEIGHT/2 + 120);
        }
    }
}

// Touch controls drawn in screen coordinates (after pop from game scale)
function drawTouchControls() {
    if (showSplash || gameOver || levelCompleted) return;

    push();
    noStroke();

    // Joystick base
    fill(255, 255, 255, 30);
    circle(joystick.baseX, joystick.baseY, joystick.radius * 2);

    // Joystick knob
    fill(255, 255, 255, joystick.active ? 120 : 60);
    circle(joystick.knobX, joystick.knobY, 40);

    // Fire button
    fill(255, 50, 50, fireBtn.active ? 120 : 50);
    circle(fireBtn.x, fireBtn.y, fireBtn.radius * 2);
    fill(255, 255, 255, 200);
    textAlign(CENTER, CENTER);
    textSize(14);
    text("FIRE", fireBtn.x, fireBtn.y);

    pop();
}

function processTouch(tx, ty, id, isNewTouch) {
    // Check fire button first
    if (dist(tx, ty, fireBtn.x, fireBtn.y) < fireBtn.radius + 20) {
        fireBtn.active = true;
        fireBtn.touchId = id;
        if (isNewTouch) keys.space = true;
        return;
    }

    // Check joystick area (generous hit zone)
    if (dist(tx, ty, joystick.baseX, joystick.baseY) < joystick.radius * 2.5) {
        joystick.active = true;
        joystick.touchId = id;
        let dx = tx - joystick.baseX;
        let dy = ty - joystick.baseY;
        let d = dist(0, 0, dx, dy);
        if (d > joystick.radius) {
            dx = dx / d * joystick.radius;
            dy = dy / d * joystick.radius;
        }
        joystick.knobX = joystick.baseX + dx;
        joystick.knobY = joystick.baseY + dy;

        // Map joystick to controls with deadzone
        let deadzone = joystick.radius * 0.25;
        keys.left = dx < -deadzone;
        keys.right = dx > deadzone;
        keys.up = dy < -deadzone;
        return;
    }
}

function processTouches(isNewTouch) {
    // Reset
    joystick.active = false;
    joystick.knobX = joystick.baseX;
    joystick.knobY = joystick.baseY;
    fireBtn.active = false;
    keys.left = false;
    keys.right = false;
    keys.up = false;

    for (let i = 0; i < touches.length; i++) {
        processTouch(touches[i].x, touches[i].y, touches[i].id, isNewTouch);
    }
}

function touchStarted() {
    unlockAudio();

    if (showSplash) {
        showSplash = false;
        resetGame();
        return false;
    }

    if (gameOver) {
        lives = 3;
        score = 0;
        shotsFired = 0;
        hits = 0;
        initialAsteroids = 2;
        resetGame();
        return false;
    }

    if (levelCompleted) {
        initialAsteroids++;
        resetGame();
        return false;
    }

    processTouches(true);
    return false;
}

function touchMoved() {
    processTouches(false);
    return false;
}

function touchEnded() {
    processTouches(false);
    return false;
}

function createAsteroid(sizeType, x, y) {
    if (x === undefined || y === undefined) {
        let edge = floor(random(4));
        switch(edge) {
            case 0: x = 0; y = random(GAME_HEIGHT); break;
            case 1: x = GAME_WIDTH; y = random(GAME_HEIGHT); break;
            case 2: x = random(GAME_WIDTH); y = 0; break;
            case 3: x = random(GAME_WIDTH); y = GAME_HEIGHT; break;
        }
    }

    let dx = random(-3, 3);
    let dy = random(-3, 3);

    let size;
    if (sizeType === 'large') size = 40;
    else if (sizeType === 'medium') size = 25;
    else if (sizeType === 'small') size = 15;

    return { x, y, dx, dy, size, sizeType };
}

function keyPressed() {
    if (showSplash && keyCode === 32) {
        showSplash = false;
        resetGame();
        return;
    }
    if (keyCode === LEFT_ARROW) keys.left = true;
    else if (keyCode === RIGHT_ARROW) keys.right = true;
    else if (keyCode === UP_ARROW) keys.up = true;
    else if (keyCode === 32) { keys.space = true; spaceHeld = true; spaceHoldTimer = 0; }
    else if (keyCode === 13 && levelCompleted) {
        initialAsteroids++;
        resetGame();
    }
}

function keyReleased() {
    if (keyCode === LEFT_ARROW) keys.left = false;
    else if (keyCode === RIGHT_ARROW) keys.right = false;
    else if (keyCode === UP_ARROW) keys.up = false;
    else if (keyCode === 32) { spaceHeld = false; spaceHoldTimer = 0; }
}

function mousePressed() {
    if (isTouchDevice) return;
    unlockAudio();
    if (gameOver) {
        let buttonX = GAME_WIDTH/2 - 100;
        let buttonY = GAME_HEIGHT/2 + 75;
        let buttonWidth = 200;
        let buttonHeight = 50;

        if (mouseX > buttonX && mouseX < buttonX + buttonWidth &&
            mouseY > buttonY && mouseY < buttonY + buttonHeight) {
            lives = 3;
            score = 0;
            shotsFired = 0;
            hits = 0;
            initialAsteroids = 2;
            resetGame();
        }
    }
}
