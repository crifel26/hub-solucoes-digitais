"use strict";

(function initLandingPage() {
  const clientesRange = document.getElementById("clientesRange");
  const xmlsRange = document.getElementById("xmlsRange");
  const clientesOut = document.getElementById("clientesOut");
  const xmlsOut = document.getElementById("xmlsOut");
  const totalXmlsOut = document.getElementById("totalXmlsOut");
  const horasMesOut = document.getElementById("horasMesOut");
  const horasAnoOut = document.getElementById("horasAnoOut");
  const economiaAnoOut = document.getElementById("economiaAnoOut");

  const selectedPlanTitle = document.getElementById("selectedPlanTitle");
  const selectedPlanDesc = document.getElementById("selectedPlanDesc");
  const selectionPanel = document.getElementById("selectionPanel");

  function formatPtBrNumber(value, decimals) {
    return value.toLocaleString("pt-BR", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    });
  }

  function updateRoiCalculator() {
    if (!clientesRange || !xmlsRange) {
      return;
    }
    const clientes = Number(clientesRange.value) || 0;
    const xmlsPorCliente = Number(xmlsRange.value) || 0;
    const totalXmls = clientes * xmlsPorCliente;

    // Estimativa conservadora: ~0,18 min (10,8 s) economizados por XML auditado + consolidado
    const horasMes = (totalXmls * 0.18) / 60;
    const horasAno = horasMes * 12;
    const custoHoraAnalista = 45;
    const economiaAno = horasAno * custoHoraAnalista;

    if (clientesOut) clientesOut.textContent = String(clientes);
    if (xmlsOut) xmlsOut.textContent = formatPtBrNumber(xmlsPorCliente, 0);
    if (totalXmlsOut) totalXmlsOut.textContent = formatPtBrNumber(totalXmls, 0) + " XMLs";
    if (horasMesOut) horasMesOut.textContent = formatPtBrNumber(horasMes, 1) + " horas";
    if (horasAnoOut) horasAnoOut.textContent = formatPtBrNumber(horasAno, 1) + " horas";
    if (economiaAnoOut) economiaAnoOut.textContent = "R$ " + formatPtBrNumber(economiaAno, 2);
  }

  if (clientesRange && xmlsRange) {
    clientesRange.addEventListener("input", updateRoiCalculator);
    xmlsRange.addEventListener("input", updateRoiCalculator);
    updateRoiCalculator();
  }

  const planButtons = document.querySelectorAll(".plan-select-btn");
  planButtons.forEach(function attachPlanHandler(button) {
    button.addEventListener("click", function onSelectPlan() {
      const planName = button.getAttribute("data-plan") || "Licença Analista";
      const planPrice = button.getAttribute("data-price") || "R$ 97";

      if (selectedPlanTitle) {
        selectedPlanTitle.textContent = "Plano selecionado: " + planName + " (" + planPrice + ")";
      }
      if (selectedPlanDesc) {
        if (planPrice === "R$ 97") {
          selectedPlanDesc.textContent =
            "Modalidade individual para 1 estação de trabalho, pagamento único, com painel 1-clique, CLI, exportação Excel PT-BR e relatório gerencial HTML.";
        } else {
          selectedPlanDesc.textContent =
            "Pacote multiusuário para até 10 estações do escritório contábil, pagamento único, ideal para padronizar o fechamento fiscal de toda a carteira.";
        }
      }
      if (selectionPanel && typeof selectionPanel.scrollIntoView === "function") {
        selectionPanel.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
    });
  });

  const faqButtons = document.querySelectorAll(".faq-btn");
  faqButtons.forEach(function attachFaqHandler(button) {
    button.addEventListener("click", function onToggleFaq() {
      const expanded = button.getAttribute("aria-expanded") === "true";
      button.setAttribute("aria-expanded", expanded ? "false" : "true");

      const indicator = button.lastElementChild;
      if (indicator) {
        indicator.textContent = expanded ? "+" : "−";
      }

      const answer = button.nextElementSibling;
      if (answer) {
        answer.classList.toggle("hidden", expanded);
      }
    });
  });
})();
