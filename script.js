(() => {
  const FRAME_COUNT = 96;
  const FRAME_PATH = (index) =>
    `smooth_scroll_animation/frames/frame_${String(index).padStart(4, "0")}.webp`;
  const FRAME_DAMPING = 9;
  const MOTION_DAMPING = 7;

  const canvas = document.getElementById("bg-canvas");
  const bg3dLayer = document.getElementById("bg-3d-layer");
  const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

  // --- Full-Viewport Live 3D Scroll Background ---
  if (canvas && bg3dLayer) {
    const context = canvas.getContext("2d", { alpha: false });
    const images = new Array(FRAME_COUNT);

    let currentFrame = 0;
    let targetFrame = 0;
    let lastRenderedFrame = -1;

    let targetTiltX = 0;
    let targetTiltY = 0;
    let currentTiltX = 0;
    let currentTiltY = 0;
    let currentProgress = 0;
    let targetProgress = 0;

    let lastTime = performance.now();
    let rafId = null;

    function drawCoverImage(img, alpha = 1) {
      if (!img || !img.complete || !img.naturalWidth) return false;

      const cw = canvas.width;
      const ch = canvas.height;
      const iw = img.naturalWidth;
      const ih = img.naturalHeight;

      const scale = Math.max(cw / iw, ch / ih);
      const drawW = iw * scale;
      const drawH = ih * scale;
      const offsetX = (cw - drawW) / 2;
      const offsetY = (ch - drawH) / 2;

      context.globalAlpha = alpha;
      context.drawImage(img, offsetX, offsetY, drawW, drawH);
      return true;
    }

    function renderFrame(framePos) {
      const clamped = Math.max(0, Math.min(FRAME_COUNT - 1, framePos));
      const lower = Math.floor(clamped);
      const upper = Math.min(FRAME_COUNT - 1, lower + 1);
      const blend = clamped - lower;

      const baseImg = images[lower];
      if (!baseImg || !baseImg.complete || !baseImg.naturalWidth) return;

      context.fillStyle = "#0b0704";
      context.globalAlpha = 1;
      context.fillRect(0, 0, canvas.width, canvas.height);

      drawCoverImage(baseImg, 1);

      if (!reducedMotionQuery.matches && blend > 0.005 && upper !== lower) {
        const nextImg = images[upper];
        if (nextImg && nextImg.complete && nextImg.naturalWidth) {
          drawCoverImage(nextImg, blend);
        }
      }

      context.globalAlpha = 1;
      lastRenderedFrame = clamped;
    }

    function resizeCanvas() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(window.innerWidth * dpr));
      canvas.height = Math.max(1, Math.floor(window.innerHeight * dpr));
      lastRenderedFrame = -1;
      renderFrame(reducedMotionQuery.matches ? 0 : currentFrame);
    }

    function updateScrollTargets() {
      if (reducedMotionQuery.matches) {
        targetProgress = 0;
        targetFrame = 0;
        currentFrame = 0;
        return;
      }

      const maxScroll = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight
      );
      const progress = Math.max(0, Math.min(1, window.scrollY / maxScroll));
      targetProgress = progress;
      targetFrame = progress * (FRAME_COUNT - 1);
    }

    function apply3DTransform() {
      if (reducedMotionQuery.matches) {
        bg3dLayer.style.transform = "none";
        return;
      }

      const zoom = 1.04 + currentProgress * 0.06;
      const shiftX = currentTiltY * -4;
      const shiftY = currentTiltX * 4;
      bg3dLayer.style.transform = `translate3d(${shiftX.toFixed(2)}px, ${shiftY.toFixed(
        2
      )}px, 0) rotateX(${currentTiltX.toFixed(3)}deg) rotateY(${currentTiltY.toFixed(
        3
      )}deg) scale(${zoom.toFixed(4)})`;
    }

    function animate(now) {
      if (reducedMotionQuery.matches) {
        rafId = null;
        return;
      }

      const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;

      const frameFactor = 1 - Math.exp(-FRAME_DAMPING * dt);
      const motionFactor = 1 - Math.exp(-MOTION_DAMPING * dt);

      const frameDiff = targetFrame - currentFrame;
      currentFrame = Math.abs(frameDiff) > 0.002 ? currentFrame + frameDiff * frameFactor : targetFrame;

      currentProgress += (targetProgress - currentProgress) * motionFactor;
      currentTiltX += (targetTiltX - currentTiltX) * motionFactor;
      currentTiltY += (targetTiltY - currentTiltY) * motionFactor;

      if (Math.abs(currentFrame - lastRenderedFrame) > 0.001) {
        renderFrame(currentFrame);
      }

      apply3DTransform();
      rafId = requestAnimationFrame(animate);
    }

    function loadFrames() {
      const countToLoad = reducedMotionQuery.matches ? 1 : FRAME_COUNT;

      for (let i = 1; i <= countToLoad; i++) {
        if (images[i - 1]) continue;
        const img = new Image();
        img.decoding = "async";
        img.src = FRAME_PATH(i);

        const onReady = () => {
          if (i - 1 === Math.round(currentFrame) || lastRenderedFrame === -1) {
            renderFrame(reducedMotionQuery.matches ? 0 : currentFrame);
          }
        };

        img.onload = () => {
          if (typeof img.decode === "function") {
            img.decode().then(onReady).catch(onReady);
          } else {
            onReady();
          }
        };

        images[i - 1] = img;
      }
    }

    window.addEventListener("scroll", updateScrollTargets, { passive: true });
    window.addEventListener("resize", () => {
      resizeCanvas();
      updateScrollTargets();
    });

    window.addEventListener(
      "pointermove",
      (event) => {
        if (reducedMotionQuery.matches || event.pointerType === "touch") return;
        const nx = (event.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
        const ny = (event.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
        targetTiltY = nx * 2.2;
        targetTiltX = -ny * 1.8;
      },
      { passive: true }
    );

    document.addEventListener("mouseleave", () => {
      targetTiltX = 0;
      targetTiltY = 0;
    });

    reducedMotionQuery.addEventListener("change", () => {
      loadFrames();
      updateScrollTargets();
      apply3DTransform();
      renderFrame(reducedMotionQuery.matches ? 0 : currentFrame);
      if (!reducedMotionQuery.matches && rafId === null) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(animate);
      }
    });

    loadFrames();
    resizeCanvas();
    updateScrollTargets();
    currentFrame = targetFrame;
    currentProgress = targetProgress;
    apply3DTransform();
    renderFrame(currentFrame);
    if (!reducedMotionQuery.matches) {
      rafId = requestAnimationFrame(animate);
    }
  }

  // --- Mobile Navigation Toggle ---
  const navToggle = document.getElementById("nav-toggle");
  const primaryNav = document.getElementById("primary-nav");

  if (navToggle && primaryNav) {
    function closeNav() {
      primaryNav.classList.remove("is-open");
      navToggle.setAttribute("aria-expanded", "false");
    }

    navToggle.addEventListener("click", () => {
      const isOpen = primaryNav.classList.toggle("is-open");
      navToggle.setAttribute("aria-expanded", String(isOpen));
    });

    primaryNav.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", closeNav);
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && primaryNav.classList.contains("is-open")) {
        closeNav();
        navToggle.focus();
      }
    });
  }

  // --- Project Details Modal ---
  const PROJECT_DETAILS = {
    "cloud-monitor": {
      type: "Cloud Infrastructure Monitoring Dashboard · Personal Project",
      title: "Cloud Monitor",
      purpose:
        "A web dashboard for displaying cloud infrastructure monitoring information and system status in an interactive interface.",
      contribution:
        "Created reusable dashboard components with React.js, JavaScript, HTML5, and CSS; integrated REST APIs; connected a React frontend with an ASP.NET Core Web API and MySQL. Worked through frontend-to-backend data integration, organizing monitoring information, and debugging across the application layers.",
      technologies: [
        "React.js",
        "JavaScript",
        "HTML5",
        "CSS",
        "C#",
        "ASP.NET Core Web API",
        "MySQL",
        "REST APIs",
        "Git",
        "GitHub"
      ],
      repoUrl: "https://github.com/akshay2413/Cloud-Monitor.git"
    },
    "predictive-control": {
      type: "Water Quality Prediction Application · Personal Project",
      title: "Data-Driven Predictive Control of Linear Processes",
      purpose:
        "An end-to-end application that uses water quality measurements to generate predictions from a Random Forest regression model.",
      contribution:
        "Developed a model using 11 water quality input features, including pH, specific conductance, dissolved oxygen, and temperature. Processed data and evaluated the model with Python, Pandas, NumPy, and Scikit-learn. Built backend services with Java and Spring Boot and contributed to connecting the React interface, backend, prediction component, and MySQL database through REST APIs.",
      technologies: [
        "Java",
        "Spring Boot",
        "React.js",
        "Python",
        "MySQL",
        "Scikit-learn",
        "Pandas",
        "NumPy",
        "REST APIs"
      ],
      repoUrl: "https://github.com/akshay2413/predictive-analysis.git"
    },
    "secure-bank": {
      type: "Full-Stack Banking Application · Personal Project",
      title: "Secure Bank",
      purpose:
        "A banking application for customer and account management, deposits, withdrawals, and transaction history.",
      contribution:
        "Implemented eight REST API operations for customer management and account transactions. Structured the backend with Controller–Service–Repository layers, connected the frontend using JavaScript and Vite, and used Spring Data JPA with MySQL for persistence.",
      technologies: [
        "Java",
        "Spring Boot",
        "Spring Data JPA",
        "React.js",
        "JavaScript",
        "Vite",
        "MySQL",
        "REST APIs",
        "Maven"
      ],
      repoUrl: "https://github.com/akshay2413/secure-bank.git"
    }
  };

  const dialog = document.getElementById("project-dialog");
  const dialogClose = document.getElementById("dialog-close");
  const dialogType = document.getElementById("dialog-type");
  const dialogTitle = document.getElementById("dialog-title");
  const dialogPurpose = document.getElementById("dialog-purpose");
  const dialogContribution = document.getElementById("dialog-contribution");
  const dialogTags = document.getElementById("dialog-tags");
  const dialogRepoLink = document.getElementById("dialog-repo-link");
  let lastTriggerButton = null;

  if (dialog && dialogClose) {
    document.querySelectorAll(".project-details-btn").forEach((button) => {
      button.addEventListener("click", () => {
        const key = button.getAttribute("data-project");
        const project = PROJECT_DETAILS[key];
        if (!project) return;

        lastTriggerButton = button;
        dialogType.textContent = project.type;
        dialogTitle.textContent = project.title;
        dialogPurpose.textContent = project.purpose;
        dialogContribution.textContent = project.contribution;

        if (dialogRepoLink && project.repoUrl) {
          dialogRepoLink.href = project.repoUrl;
          dialogRepoLink.textContent = project.repoUrl;
        }

        dialogTags.innerHTML = "";
        project.technologies.forEach((tech) => {
          const li = document.createElement("li");
          li.textContent = tech;
          dialogTags.appendChild(li);
        });

        if (typeof dialog.showModal === "function") {
          dialog.showModal();
        } else {
          dialog.setAttribute("open", "");
        }
      });
    });

    function closeDialog() {
      if (typeof dialog.close === "function") {
        dialog.close();
      } else {
        dialog.removeAttribute("open");
      }
      if (lastTriggerButton) {
        lastTriggerButton.focus();
      }
    }

    dialogClose.addEventListener("click", closeDialog);
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) {
        closeDialog();
      }
    });
  }

  // --- Copy Email Action ---
  const copyBtn = document.getElementById("copy-email-btn");
  if (copyBtn) {
    copyBtn.addEventListener("click", async () => {
      const email = copyBtn.getAttribute("data-email");
      if (!email) return;
      try {
        await navigator.clipboard.writeText(email);
        copyBtn.textContent = "Copied";
        setTimeout(() => {
          copyBtn.textContent = "Copy";
        }, 2000);
      } catch {
        copyBtn.textContent = "Copy failed";
        setTimeout(() => {
          copyBtn.textContent = "Copy";
        }, 2000);
      }
    });
  }

  // --- Portfolio AI Assistant (Strictly Grounded in Akshay's Verified Profile) ---
  const aiLauncher = document.getElementById("ai-launcher");
  const aiPanel = document.getElementById("ai-panel");
  const aiClose = document.getElementById("ai-close");
  const aiReset = document.getElementById("ai-reset");
  const aiMessages = document.getElementById("ai-messages");
  const aiForm = document.getElementById("ai-form");
  const aiInput = document.getElementById("ai-input");
  const aiPrompts = document.getElementById("ai-prompts");

  if (aiLauncher && aiPanel && aiClose && aiReset && aiMessages && aiForm && aiInput) {
    const TECH_DETAILS = [
      {
        keys: ["java", "spring boot", "spring", "jpa", "spring data jpa", "maven"],
        name: "Java & Spring Boot",
        detail:
          "Akshay worked on backend services and REST APIs using Java and Spring Boot during his 6-month internship at Gradtwin, built backend services for the Data-Driven Predictive Control water quality app, and implemented eight REST API operations using Controller–Service–Repository layers, Spring Data JPA, and Maven in Secure Bank."
      },
      {
        keys: ["python", "scikit", "scikit-learn", "sklearn", "pandas", "numpy", "random forest", "machine learning", "ml", "regression", "water"],
        name: "Python & Machine Learning",
        detail:
          "Akshay used Python for data and machine-learning tasks during his Gradtwin internship and built a Random Forest regression model using 11 water quality input features (including pH, specific conductance, dissolved oxygen, and temperature) with Python, Pandas, NumPy, and Scikit-learn."
      },
      {
        keys: ["react", "react.js", "javascript", "js", "vite", "html", "html5", "css", "frontend"],
        name: "Frontend (React.js, JavaScript, Vite, HTML5, CSS)",
        detail:
          "Akshay created reusable dashboard components with React.js, JavaScript, HTML5, and CSS for Cloud Monitor, connected a React.js interface in the water quality prediction workflow, and built the Secure Bank frontend using React.js, JavaScript, and Vite."
      },
      {
        keys: ["c#", "csharp", "asp.net", "asp.net core", ".net", "dotnet"],
        name: "C# & ASP.NET Core Web API",
        detail:
          "In Cloud Monitor, Akshay connected a React.js frontend with an ASP.NET Core Web API written in C# and MySQL, integrating REST APIs and debugging across the application layers."
      },
      {
        keys: ["mysql", "sql", "database", "databases", "persistence"],
        name: "MySQL",
        detail:
          "Akshay integrated backend services with MySQL for data storage and retrieval across his Gradtwin internship, Cloud Monitor, Data-Driven Predictive Control of Linear Processes, and Secure Bank (via Spring Data JPA)."
      },
      {
        keys: ["rest", "api", "apis", "rest api", "rest apis", "backend"],
        name: "REST APIs & Backend Architecture",
        detail:
          "Akshay built and worked with REST APIs at Gradtwin, integrated REST endpoints in Cloud Monitor and the water quality prediction app, and implemented eight REST API operations structured with Controller–Service–Repository layers in Secure Bank."
      },
      {
        keys: ["git", "github", "tools"],
        name: "Git & GitHub",
        detail:
          "Akshay used Git and GitHub in his development workflow (including Cloud Monitor). You can view his profile at https://github.com/akshay2413."
      }
    ];

    function buildBotNode(blocks) {
      const container = document.createElement("div");
      blocks.forEach((block) => {
        if (block.type === "p") {
          const p = document.createElement("p");
          p.textContent = block.text;
          if (block.links) {
            p.appendChild(document.createTextNode(" "));
            block.links.forEach((linkInfo, idx) => {
              const a = document.createElement("a");
              a.href = linkInfo.href;
              a.textContent = linkInfo.label;
              if (linkInfo.external) {
                a.target = "_blank";
                a.rel = "noopener noreferrer";
              }
              p.appendChild(a);
              if (idx < block.links.length - 1) {
                p.appendChild(document.createTextNode(" · "));
              }
            });
          }
          container.appendChild(p);
        } else if (block.type === "ul") {
          const ul = document.createElement("ul");
          block.items.forEach((item) => {
            const li = document.createElement("li");
            li.textContent = item;
            ul.appendChild(li);
          });
          container.appendChild(ul);
        }
      });
      return container;
    }

    function generateAkshayReply(rawQuery) {
      const q = rawQuery.toLowerCase().trim();

      if (/^(hi|hello|hey|hii|helo|good morning|good afternoon|good evening)\b/.test(q)) {
        return buildBotNode([
          {
            type: "p",
            text: "Hi! How can I help you?"
          }
        ]);
      }

      if (/(how are you|how's it going|how are u|whats up|what's up)/.test(q)) {
        return buildBotNode([
          {
            type: "p",
            text: "I'm doing well, thanks! How can I help you?"
          }
        ]);
      }

      if (/^(thanks|thank you|thx|cool|awesome|nice|great|got it|ok|okay)\b/.test(q)) {
        return buildBotNode([
          {
            type: "p",
            text: "You're welcome! Let me know if you need anything else."
          }
        ]);
      }

      if (/^(bye|goodbye|see you|take care)\b/.test(q)) {
        return buildBotNode([
          {
            type: "p",
            text: "Goodbye! Thanks for visiting."
          }
        ]);
      }

      if (/(what can you do|help me|how do you work)/.test(q)) {
        return buildBotNode([
          {
            type: "p",
            text:
              "Ask me specifically about Akshay's contact details, resume, skills, Gradtwin internship, projects, or education, and I'll give you just that information."
          }
        ]);
      }

      // Specific single-channel contact requests
      if (/\b(email|e-mail|mail|gmail)\b/.test(q) && !/\b(contact|details|reach|connect|linkedin|github)\b/.test(q)) {
        return buildBotNode([
          {
            type: "p",
            text: "Email:",
            links: [{ label: "akshay200475@gmail.com", href: "mailto:akshay200475@gmail.com" }]
          }
        ]);
      }

      if (/\blinkedin\b/.test(q) && !/\b(contact|details|reach|connect|email|github)\b/.test(q)) {
        return buildBotNode([
          {
            type: "p",
            text: "LinkedIn:",
            links: [
              {
                label: "linkedin.com/in/akshay-m-901652253",
                href: "https://www.linkedin.com/in/akshay-m-901652253",
                external: true
              }
            ]
          }
        ]);
      }

      if (/\bgithub\b/.test(q) && !/\b(contact|details|reach|connect|email|linkedin|skill|skills|tool|tools|cloud monitor)\b/.test(q)) {
        return buildBotNode([
          {
            type: "p",
            text: "GitHub:",
            links: [
              {
                label: "github.com/akshay2413",
                href: "https://github.com/akshay2413",
                external: true
              }
            ]
          }
        ]);
      }

      if (/(contact|reach|connect|hire|linkedin|github|email)/.test(q)) {
        return buildBotNode([
          {
            type: "ul",
            items: [
              "Email: akshay200475@gmail.com",
              "GitHub: https://github.com/akshay2413",
              "LinkedIn: https://www.linkedin.com/in/akshay-m-901652253"
            ]
          },
          {
            type: "p",
            text: "",
            links: [
              { label: "Email", href: "mailto:akshay200475@gmail.com" },
              { label: "GitHub", href: "https://github.com/akshay2413", external: true },
              {
                label: "LinkedIn",
                href: "https://www.linkedin.com/in/akshay-m-901652253",
                external: true
              }
            ]
          }
        ]);
      }

      if (/\b(resume|cv|pdf)\b/.test(q)) {
        return buildBotNode([
          {
            type: "p",
            text: "Download Akshay's resume:",
            links: [{ label: "Akshay_M_Resume.pdf", href: "Akshay_M_Resume.pdf" }]
          }
        ]);
      }

      if (/(cloud monitor|monitoring|dashboard)/.test(q)) {
        return buildBotNode([
          {
            type: "p",
            text:
              "Cloud Monitor — A web dashboard for displaying cloud infrastructure monitoring information and system status in an interactive interface."
          },
          {
            type: "p",
            text:
              "Work: Created reusable React.js, JavaScript, HTML5, and CSS components; integrated REST APIs; connected the React frontend with an ASP.NET Core Web API (C#) and MySQL, debugging across layers."
          },
          {
            type: "p",
            text:
              "Technologies: React.js, JavaScript, HTML5, CSS, C#, ASP.NET Core Web API, MySQL, REST APIs, Git, GitHub."
          },
          {
            type: "p",
            text: "Repository:",
            links: [
              {
                label: "github.com/akshay2413/Cloud-Monitor.git",
                href: "https://github.com/akshay2413/Cloud-Monitor.git",
                external: true
              }
            ]
          }
        ]);
      }

      if (/(secure bank|banking|bank|deposit|withdraw|controller|eight)/.test(q)) {
        return buildBotNode([
          {
            type: "p",
            text:
              "Secure Bank — A banking application for customer and account management, deposits, withdrawals, and transaction history."
          },
          {
            type: "p",
            text:
              "Work: Implemented eight REST API operations with Controller–Service–Repository layers, Spring Data JPA, and MySQL persistence, connected to a React.js, JavaScript, and Vite frontend."
          },
          {
            type: "p",
            text:
              "Technologies: Java, Spring Boot, Spring Data JPA, React.js, JavaScript, Vite, MySQL, REST APIs, Maven."
          },
          {
            type: "p",
            text: "Repository:",
            links: [
              {
                label: "github.com/akshay2413/secure-bank.git",
                href: "https://github.com/akshay2413/secure-bank.git",
                external: true
              }
            ]
          }
        ]);
      }

      if (/(predictive|water|random forest|11|eleven|ph|dissolved oxygen|conductance)/.test(q)) {
        return buildBotNode([
          {
            type: "p",
            text:
              "Data-Driven Predictive Control of Linear Processes — An end-to-end water quality prediction application using a Random Forest regression model."
          },
          {
            type: "p",
            text:
              "Work: Built the model on 11 water quality input features (including pH, specific conductance, dissolved oxygen, and temperature) with Python, Pandas, NumPy, and Scikit-learn; built Java/Spring Boot backend services and connected the React.js UI, prediction model, and MySQL via REST APIs."
          },
          {
            type: "p",
            text:
              "Technologies: Java, Spring Boot, React.js, Python, MySQL, Scikit-learn, Pandas, NumPy, REST APIs."
          },
          {
            type: "p",
            text: "Repository:",
            links: [
              {
                label: "github.com/akshay2413/predictive-analysis.git",
                href: "https://github.com/akshay2413/predictive-analysis.git",
                external: true
              }
            ]
          }
        ]);
      }

      if (/(repo|repository|source code|live url|demo link|project link)/.test(q)) {
        return buildBotNode([
          {
            type: "p",
            text: "Project repositories:"
          },
          {
            type: "p",
            text: "Cloud Monitor:",
            links: [
              {
                label: "github.com/akshay2413/Cloud-Monitor.git",
                href: "https://github.com/akshay2413/Cloud-Monitor.git",
                external: true
              }
            ]
          },
          {
            type: "p",
            text: "Data-Driven Predictive Control:",
            links: [
              {
                label: "github.com/akshay2413/predictive-analysis.git",
                href: "https://github.com/akshay2413/predictive-analysis.git",
                external: true
              }
            ]
          },
          {
            type: "p",
            text: "Secure Bank:",
            links: [
              {
                label: "github.com/akshay2413/secure-bank.git",
                href: "https://github.com/akshay2413/secure-bank.git",
                external: true
              }
            ]
          }
        ]);
      }

      if (/(gradtwin|intern|internship|experience|work history|responsibilities)/.test(q)) {
        return buildBotNode([
          {
            type: "p",
            text: "Full-Stack Developer Intern — Gradtwin (6 months)"
          },
          {
            type: "ul",
            items: [
              "Worked on backend services using Java and Spring Boot.",
              "Built and worked with REST APIs between application components.",
              "Integrated services with MySQL for data storage and retrieval.",
              "Used Python for data and machine-learning tasks.",
              "Collaborated on turning project requirements into features and resolving development issues.",
              "Contributed to a water quality prediction workflow with a Random Forest model (11 input features), Java Spring Boot backend, React.js frontend, REST APIs, and MySQL."
            ]
          }
        ]);
      }

      if (/(project|projects|built|portfolio|created)/.test(q)) {
        return buildBotNode([
          {
            type: "ul",
            items: [
              "Cloud Monitor — Cloud infrastructure monitoring dashboard (React.js, JavaScript, HTML5, CSS, C#, ASP.NET Core Web API, MySQL, REST APIs).",
              "Data-Driven Predictive Control of Linear Processes — Water quality prediction app with Random Forest regression (Python, Pandas, NumPy, Scikit-learn, Java, Spring Boot, React.js, MySQL).",
              "Secure Bank — Full-stack banking app with eight REST API operations (Java, Spring Boot, Spring Data JPA, React.js, Vite, MySQL, Maven)."
            ]
          }
        ]);
      }

      if (/\b(college|degree|panimalar|b\.?tech|study|studied|graduate)\b/.test(q) && !/\b(certif|fita|simplilearn|oracle|oci)\b/.test(q)) {
        return buildBotNode([
          {
            type: "p",
            text: "Computer Science and Business Science — Panimalar College."
          }
        ]);
      }

      if (/\b(certif|certificate|certificates|fita|simplilearn|oracle|oci|generative ai|training|course)\b/.test(q) && !/\b(education|college|degree|panimalar)\b/.test(q)) {
        return buildBotNode([
          {
            type: "ul",
            items: [
              "Master Program in Full Stack — FITA Training",
              "Java Programming for Beginners — Simplilearn",
              "OCI Professional Generative AI — Oracle"
            ]
          }
        ]);
      }

      if (/(education|qualification|academic)/.test(q)) {
        return buildBotNode([
          {
            type: "ul",
            items: [
              "Degree: Computer Science and Business Science — Panimalar College",
              "Training: Master Program in Full Stack — FITA Training",
              "Certification: Java Programming for Beginners — Simplilearn",
              "Certification: OCI Professional Generative AI — Oracle"
            ]
          }
        ]);
      }

      // Check specific technology questions
      const matchedTech = TECH_DETAILS.filter((entry) =>
        entry.keys.some((k) => new RegExp(`\\b${k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(q))
      );

      if (matchedTech.length > 0) {
        return buildBotNode(
          matchedTech.map((entry) => ({
            type: "p",
            text: entry.detail
          }))
        );
      }

      if (/(skill|skills|stack|tech|technologies|language|languages|know)/.test(q)) {
        return buildBotNode([
          {
            type: "ul",
            items: [
              "Languages: Java, Python, JavaScript, C#",
              "Frontend: React.js, Vite, HTML5, CSS",
              "Backend & APIs: Spring Boot, Spring Data JPA, ASP.NET Core Web API, REST APIs",
              "Databases: MySQL",
              "Machine Learning & Data: Scikit-learn, Pandas, NumPy, Random Forest Regression",
              "Tools & Build: Git, GitHub, Maven"
            ]
          }
        ]);
      }

      if (/(who is akshay|about|introduce|summary|background|tell me about)/.test(q)) {
        return buildBotNode([
          {
            type: "p",
            text:
              "Akshay is an entry-level software engineer and recent Computer Science and Business Science graduate from Panimalar College, focused on full-stack development, backend systems, REST APIs, MySQL, and machine learning."
          }
        ]);
      }

      return buildBotNode([
        {
          type: "p",
          text:
            "That detail isn't listed in Akshay's portfolio. You can ask about his contact details, resume, Gradtwin internship, projects, skills, or education."
        }
      ]);
    }

    function appendMessage(content, sender) {
      const msg = document.createElement("div");
      msg.className = `ai-msg ${sender === "user" ? "ai-msg-user" : "ai-msg-bot"}`;
      if (typeof content === "string") {
        msg.textContent = content;
      } else {
        msg.appendChild(content);
      }
      aiMessages.appendChild(msg);
      aiMessages.scrollTop = aiMessages.scrollHeight;
      return msg;
    }

    function seedGreeting() {
      aiMessages.innerHTML = "";
      appendMessage(
        buildBotNode([
          {
            type: "p",
            text:
              "Hi! How can I help you? Feel free to ask me anything about Akshay—his internship, projects, skills, or how to get in touch."
          }
        ]),
        "bot"
      );
    }

    function handleQuestion(raw) {
      const question = raw.trim();
      if (!question) return;

      appendMessage(question, "user");
      aiInput.value = "";

      if (reducedMotionQuery.matches) {
        appendMessage(generateAkshayReply(question), "bot");
        return;
      }

      const typingEl = document.createElement("div");
      typingEl.className = "ai-msg ai-msg-bot ai-msg-typing";
      typingEl.textContent = "Thinking...";
      aiMessages.appendChild(typingEl);
      aiMessages.scrollTop = aiMessages.scrollHeight;

      setTimeout(() => {
        typingEl.remove();
        appendMessage(generateAkshayReply(question), "bot");
      }, 260);
    }

    function openAssistant() {
      aiPanel.hidden = false;
      aiLauncher.setAttribute("aria-expanded", "true");
      aiInput.focus();
    }

    function closeAssistant() {
      aiPanel.hidden = true;
      aiLauncher.setAttribute("aria-expanded", "false");
      aiLauncher.focus();
    }

    seedGreeting();

    aiLauncher.addEventListener("click", () => {
      if (aiPanel.hidden) {
        openAssistant();
      } else {
        closeAssistant();
      }
    });

    aiClose.addEventListener("click", closeAssistant);
    aiReset.addEventListener("click", () => {
      seedGreeting();
      aiInput.focus();
    });

    aiForm.addEventListener("submit", (event) => {
      event.preventDefault();
      handleQuestion(aiInput.value);
    });

    if (aiPrompts) {
      aiPrompts.querySelectorAll(".ai-chip").forEach((chip) => {
        chip.addEventListener("click", () => {
          const question = chip.getAttribute("data-question");
          if (question) handleQuestion(question);
        });
      });
    }

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !aiPanel.hidden) {
        closeAssistant();
      }
    });
  }
})();
