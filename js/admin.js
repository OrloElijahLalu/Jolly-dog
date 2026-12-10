document.addEventListener("DOMContentLoaded", function () {
    const ordersContainer = document.getElementById("admin-orders-list");
    const filterLinks = document.querySelectorAll("#status-filters a");
    let currentFilter = "ALL";
    let allOrders = [];

    function formatPrice(amount) {
        return "₱" + Number(amount).toFixed(2);
    }

    async function getOrders() {
        const response = await fetch("api/get_orders.php");
        if (!response.ok) throw new Error("Could not load orders.");
        allOrders = await response.json();
        if (!Array.isArray(allOrders)) throw new Error("Unexpected response from the server.");
    }

    async function updateOrderStatus(referenceNumber, newStatus) {
        const response = await fetch("api/update_status.php", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                reference_number: referenceNumber,
                order_status: newStatus
            })
        });
        const result = await response.json();
        if (!response.ok || !result.success) throw new Error(result.message || "Status update failed.");
    }

    async function renderDashboard() {
        try {
            await getOrders();

            let pendingCount = 0;
            let totalDishes = 0;
            let totalSales = 0;

            allOrders.forEach(order => {
                if (order.order_status !== "Cancelled") totalSales += Number(order.total_amount);
                if (order.order_status === "Pending" || order.order_status === "Preparing") pendingCount++;
                order.items.forEach(item => totalDishes += Number(item.quantity));
            });

            document.getElementById("stat-total-orders").textContent = allOrders.length;
            document.getElementById("stat-pending-orders").textContent = pendingCount;
            document.getElementById("stat-total-dishes").textContent = totalDishes;
            document.getElementById("stat-total-sales").textContent = formatPrice(totalSales);

            const filteredOrders = currentFilter === "ALL"
                ? allOrders
                : allOrders.filter(order => order.order_status === currentFilter);

            ordersContainer.innerHTML = "";
            if (filteredOrders.length === 0) {
                ordersContainer.innerHTML = `<div class="empty-orders">
                    <h3>No orders found${currentFilter !== "ALL" ? " in '" + currentFilter + "'" : ""}.</h3>
                    <p>Orders submitted from checkout will appear here automatically.</p>
                </div>`;
                return;
            }

            filteredOrders.forEach(order => {
                const dishCount = order.items.reduce((sum, item) => sum + Number(item.quantity), 0);
                const itemsHtml = order.items.map(item => `
                    <div class="dish-row">
                        <span><strong>${item.quantity}x</strong> ${escapeHtml(item.name)}</span>
                        <span>${formatPrice(item.price * item.quantity)}</span>
                    </div>`).join("");

                const card = document.createElement("div");
                card.className = "order-card";
                card.innerHTML = `
                    <div class="order-top">
                        <div class="order-badges">
                            <span class="ref-badge">${escapeHtml(order.reference_number)}</span>
                            <span class="status-pill status-${order.order_status.toLowerCase().replace(/\s+/g, "-")}">${escapeHtml(order.order_status)}</span>
                        </div>
                        <span class="order-time"><strong>Placed:</strong> ${escapeHtml(order.created_at)}</span>
                    </div>
                    <div class="order-meta">
                        <div><strong>Customer:</strong> ${escapeHtml(order.customer_name)}</div>
                        <div><strong>Phone:</strong> ${escapeHtml(order.phone_number)}</div>
                        <div><strong>Email:</strong> ${escapeHtml(order.customer_email)}</div>
                        <div><strong>Pickup Window:</strong> ${escapeHtml(order.pickup_time)}</div>
                    </div>
                    <div class="dish-list">
                        <h4>Ordered Dishes (${dishCount} total item${dishCount === 1 ? "" : "s"})</h4>
                        ${itemsHtml}
                    </div>
                    <div class="order-footer">
                        <div class="order-total">Cash on Pick-Up Due: ${formatPrice(order.total_amount)}</div>
                        <div class="status-controls">
                            <select class="status-select">
                                ${["Pending","Preparing","Ready for Pickup","Completed","Cancelled"].map(status =>
                                    `<option value="${status}" ${order.order_status === status ? "selected" : ""}>${status}</option>`
                                ).join("")}
                            </select>
                            <button type="button" class="update-status-btn">Update Status</button>
                        </div>
                    </div>`;

                card.querySelector(".update-status-btn").addEventListener("click", async function () {
                    const button = this;
                    button.disabled = true;
                    try {
                        await updateOrderStatus(order.reference_number, card.querySelector(".status-select").value);
                        await renderDashboard();
                    } catch (error) {
                        alert(error.message);
                        button.disabled = false;
                    }
                });
                ordersContainer.appendChild(card);
            });
        } catch (error) {
            ordersContainer.innerHTML = `<div class="empty-orders"><h3>Unable to load orders.</h3><p>${escapeHtml(error.message)}</p></div>`;
        }
    }

    function escapeHtml(value) {
        return String(value).replace(/[&<>"']/g, char => ({
            "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
        }[char]));
    }

    filterLinks.forEach(link => link.addEventListener("click", function (event) {
        event.preventDefault();
        filterLinks.forEach(item => item.classList.remove("active-filter"));
        link.classList.add("active-filter");
        currentFilter = link.dataset.filter;
        renderDashboard();
    }));

    // Refresh the dashboard periodically so new customer orders appear.
    renderDashboard();
    setInterval(renderDashboard, 15000);
});
