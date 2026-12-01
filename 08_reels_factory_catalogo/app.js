"use strict";

(function initReelsLanding() {
  const NICHE_SAMPLES = {
    varejo: {
      csv: "Smartwatch Fit Pro AMOLED 46mm;R$ 349,90;10x de R$ 34,99 sem juros;Tela AMOLED Alto Brilho|Bateria 10 dias|5ATM;imagens/smartwatch_pro.png;Garanta o seu no WhatsApp",
      titulo: "Smartwatch Fit Pro AMOLED 46mm",
      preco: "R$ 349,90",
      parcela: "10x de R$ 34,99 sem juros",
      destaques: "Tela AMOLED Alto Brilho • Bateria 10 dias • 5ATM",
      cta: "Garanta o seu no WhatsApp"
    },
    imobiliaria: {
      csv: "Apartamento Garden 2 Quartos Centro;R$ 385.000;Entrada facilitada + Financiamento;78m² Área Privativa|Varanda Gourmet|2 Vagas Cobertas;imagens/apto_garden.png;Agende sua Visita Hoje",
      titulo: "Apartamento Garden 2 Quartos Centro",
      preco: "R$ 385.000",
      parcela: "Entrada facilitada + Financiamento",
      destaques: "78m² Área Privativa • Varanda Gourmet • 2 Vagas Cobertas",
      cta: "Agende sua Visita Hoje"
    },
    revenda: {
      csv: "Hatch 1.6 Flex Completo 2023;R$ 68.900;Parcelas a partir de R$ 1.290/mês;Laudo Cautelar Aprovado|Único Dono|IPVA Quitadaço;imagens/carro_hatch.png;Simule seu Financiamento",
      titulo: "Hatch 1.6 Flex Completo 2023",
      preco: "R$ 68.900",
      parcela: "Parcelas a partir de R$ 1.290/mês",
      destaques: "Laudo Cautelar Aprovado • Único Dono • IPVA Quitadaço",
      cta: "Simule seu Financiamento"
    }
  };

  function formatPtBr(value, decimals) {
    return value.toLocaleString("pt-BR", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    });
  }

  // Simulador de Nicho CSV -> Preview
  const csvSampleOut = document.getElementById("csvSampleOut");
  const prevTitulo = document.getElementById("prevTitulo");
  const prevPreco = document.getElementById("prevPreco");
  const prevParcela = document.getElementById("prevParcela");
  const prevDestaques = document.getElementById("prevDestaques");
  const prevCta = document.getElementById("prevCta");
  const tabButtons = document.querySelectorAll(".tab-btn");

  function setActiveNiche(nicheKey) {
    const sample = NICHE_SAMPLES[nicheKey] || NICHE_SAMPLES.varejo;
    if (csvSampleOut) csvSampleOut.textContent = sample.csv;
    if (prevTitulo) prevTitulo.textContent = sample.titulo;
    if (prevPreco) prevPreco.textContent = sample.preco;
    if (prevParcela) prevParcela.textContent = sample.parcela;
    if (prevDestaques) prevDestaques.textContent = sample.destaques;
    if (prevCta) prevCta.textContent = sample.cta;

    tabButtons.forEach(function toggleActiveTab(btn) {
      const isMatch = btn.getAttribute("data-niche") === nicheKey;
      btn.classList.toggle("active", isMatch);
    });
  }

  tabButtons.forEach(function attachTabClick(btn) {
    btn.addEventListener("click", function onTabClick() {
      const key = btn.getAttribute("data-niche") || "varejo";
      setActiveNiche(key);
    });
  });
  setActiveNiche("varejo");

  // Calculadora ROI
  const videosMesRange = document.getElementById("videosMesRange");
  const custoVideoRange = document.getElementById("custoVideoRange");
  const videosMesOut = document.getElementById("videosMesOut");
  const custoVideoOut = document.getElementById("custoVideoOut");
  const gastoMesOut = document.getElementById("gastoMesOut");
  const economiaAnoOut = document.getElementById("economiaAnoOut");
  const paybackOut = document.getElementById("paybackOut");
  const horasMesOut = document.getElementById("horasMesOut");

  function updateRoi() {
    if (!videosMesRange || !custoVideoRange) return;
    const videosMes = Number(videosMesRange.value) || 0;
    const custoPorVideo = Number(custoVideoRange.value) || 0;
    const gastoMes = videosMes * custoPorVideo;
    const economiaAno = Math.max(gastoMes * 12 - 147, 0);
    const videosPayback = custoPorVideo > 0 ? Math.max(1, Math.ceil(147 / custoPorVideo)) : 1;
    const horasPoupadas = videosMes * 1.5;

    if (videosMesOut) videosMesOut.textContent = videosMes + " vídeos";
    if (custoVideoOut) custoVideoOut.textContent = "R$ " + formatPtBr(custoPorVideo, 2);
    if (gastoMesOut) gastoMesOut.textContent = "R$ " + formatPtBr(gastoMes, 2);
    if (economiaAnoOut) economiaAnoOut.textContent = "R$ " + formatPtBr(economiaAno, 2);
    if (paybackOut) {
      paybackOut.textContent = "Em " + videosPayback + (videosPayback === 1 ? " vídeo" : " vídeos");
    }
    if (horasMesOut) horasMesOut.textContent = formatPtBr(horasPoupadas, 1) + " horas";
  }

  if (videosMesRange && custoVideoRange) {
    videosMesRange.addEventListener("input", updateRoi);
    custoVideoRange.addEventListener("input", updateRoi);
    updateRoi();
  }

  // Seletor de planos e briefing seguro
  const selectedPlanTitle = document.getElementById("selectedPlanTitle");
  const selectedPlanDesc = document.getElementById("selectedPlanDesc");
  const orderBriefText = document.getElementById("orderBriefText");
  const copyBriefBtn = document.getElementById("copyBriefBtn");
  const copyFeedback = document.getElementById("copyFeedback");
  const planButtons = document.querySelectorAll(".plan-select-btn");

  function selectPlan(planName, planPrice) {
    if (selectedPlanTitle) {
      selectedPlanTitle.textContent = "Plano selecionado: " + planName + " (" + planPrice + ")";
    }
    if (selectedPlanDesc) {
      selectedPlanDesc.textContent =
        planPrice === "R$ 290"
          ? "Envie sua planilha CSV (ou lista de 5 itens + fotos) com o resumo abaixo para receber os 5 Reels 9:16 finalizados."
          : "Licença local vitalícia para Windows sem mensalidade. Utilize o resumo abaixo no checkout ou atendimento comercial.";
    }
    if (orderBriefText) {
      const entrega =
        planPrice === "R$ 290"
          ? "Entrega: 5 vídeos MP4 1080x1920 personalizados + miniaturas WebP + CSV modelo"
          : "Entrega: Software ReelsFactory Local (Painel Tkinter + CLI) + catálogo exemplo";
      orderBriefText.textContent =
        "PRODUTO: ReelsFactory Local 9:16\n" +
        "PLANO: " + planName + " (" + planPrice + ")\n" +
        "FORMATO: MP4 Vertical 1080x1920 (H.264 / AAC)\n" +
        entrega;
    }
    if (copyFeedback) {
      copyFeedback.textContent = "";
    }
  }

  planButtons.forEach(function attachPlanClick(btn) {
    btn.addEventListener("click", function onPlanClick() {
      const name = btn.getAttribute("data-plan") || "Ferramenta Vitalícia";
      const price = btn.getAttribute("data-price") || "R$ 147";
      selectPlan(name, price);
      const panel = document.getElementById("selectionPanel");
      if (panel && typeof panel.scrollIntoView === "function") {
        panel.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
    });
  });

  selectPlan("Ferramenta Vitalícia", "R$ 147");

  if (copyBriefBtn && orderBriefText) {
    copyBriefBtn.addEventListener("click", function onCopyBrief() {
      const text = orderBriefText.textContent || "";
      if (!text) return;
      if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        navigator.clipboard.writeText(text).then(
          function onCopied() {
            if (copyFeedback) copyFeedback.textContent = "Resumo copiado com sucesso!";
          },
          function onCopyError() {
            if (copyFeedback) copyFeedback.textContent = "Selecione e copie o texto acima manualmente.";
          }
        );
      } else if (copyFeedback) {
        copyFeedback.textContent = "Selecione o texto do quadro acima para copiar.";
      }
    });
  }
})();
