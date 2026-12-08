document.addEventListener("DOMContentLoaded", function () {

    // =========================================================================
    // DATA LAYER (Currently uses localStorage; swap to PHP fetch() later)
    // Lines 6-28, ito lang kailangan palitan here: ----------------------------------------------------
    const OrderAPI = {
        async getOrders() {
            // TODO (Database Phase): Replace with:
            // const res = await fetch("get_orders.php");
            // return await res.json();
            return JSON.parse(localStorage.getItem("kanto_orders")) || [];
        },

        async updateOrderStatus(referenceNumber, newStatus) {
            // TODO (Database Phase): Replace with:
            // await fetch("update_status.php", {
            //     method: "POST",
            //     headers: { "Content-Type": "application/json" },
            //     body: JSON.stringify({ reference_number: referenceNumber, order_status: newStatus })
            // });
            const orders = JSON.parse(localStorage.getItem("kanto_orders")) || [];
            const target = orders.find(o => o.reference_number === referenceNumber);
            if (target) {
                target.order_status = newStatus;
                localStorage.setItem("kanto_orders", JSON.stringify(orders));
            }
        }
    };

    //-------------------------------------------------------------------------------------------------

    // =========================================================================
    // UI RENDERING & EVENTS (No changes needed when connecting database)
    // =========================================================================
    const ordersContainer = document.getElementById("admin-orders-list");
    const filterLinks = document.querySelectorAll("#status-filters a");
    let currentFilter = "ALL";

    function formatPrice(amount) {
        return "₱" + Number(amount).toFixed(2);
    }

    async function renderDashboard() {
        const allOrders = await OrderAPI.getOrders();

        // Update top summary cards
        let pendingCount = 0;
        let totalDishes = 0;
        let totalSales = 0;

        allOrders.forEach(order => {
            totalSales += Number(order.total_amount);
            if (order.order_status === "Pending" || order.order_status === "Preparing") {
                pendingCount++;
            }
            order.items.forEach(item => {
                totalDishes += Number(item.quantity);
            });
        });

        document.getElementById("stat-total-orders").textContent = allOrders.length;
        document.getElementById("stat-pending-orders").textContent = pendingCount;
        document.getElementById("stat-total-dishes").textContent = totalDishes;
        document.getElementById("stat-total-sales").textContent = formatPrice(totalSales);

        // Filter orders for display
        const filteredOrders = currentFilter === "ALL"
            ? allOrders
            : allOrders.filter(o => o.order_status === currentFilter);

        ordersContainer.innerHTML = "";

        if (filteredOrders.length === 0) {
            ordersContainer.innerHTML = `
                <div class="empty-orders">
                    <h3>No orders found${currentFilter !== "ALL" ? " in '" + currentFilter + "'" : ""}.</h3>
                    <p>Orders submitted from checkout.html will appear here automatically.</p>
                </div>
            `;
            return;
        }

        filteredOrders.forEach(order => {
            const dishCountInOrder = order.items.reduce((sum, item) => sum + Number(item.quantity), 0);

            const itemsHtml = order.items.map(item => `
                <div class="dish-row">
                    <span><strong>${item.quantity}x</strong> ${item.name}</span>
                    <span>${formatPrice(item.price * item.quantity)}</span>
                </div>
            `).join("");

            const card = document.createElement("div");
            card.className = "order-card";
            card.innerHTML = `
                <div class="order-top">
                    <div class="order-badges">
                        <span class="ref-badge">${order.reference_number}</span>
                        <span class="status-pill status-${order.order_status.toLowerCase().replace(/\s+/g, "-")}">
                            ${order.order_status}
                        </span>
                    </div>
                    <span class="order-time"><strong>Placed:</strong> ${order.created_at}</span>
                </div>

                <div class="order-meta">
                    <div><strong>Customer:</strong> ${order.customer_name}</div>
                    <div><strong>Phone:</strong> ${order.phone_number}</div>
                    <div><strong>Email:</strong> ${order.customer_email}</div>
                    <div><strong>Pickup Window:</strong> ${order.pickup_time}</div>
                </div>

                <div class="dish-list">
                    <h4>Ordered Dishes (${dishCountInOrder} total item${dishCountInOrder === 1 ? "" : "s"})</h4>
                    ${itemsHtml}
                </div>

                <div class="order-footer">
                    <div class="order-total">
                        Cash on Pick-Up Due: ${formatPrice(order.total_amount)}
                    </div>

                    <div class="status-controls">
                        <select class="status-select">
                            <option value="Pending" ${order.order_status === "Pending" ? "selected" : ""}>Pending</option>
                            <option value="Preparing" ${order.order_status === "Preparing" ? "selected" : ""}>Preparing</option>
                            <option value="Ready for Pickup" ${order.order_status === "Ready for Pickup" ? "selected" : ""}>Ready for Pickup</option>
                            <option value="Completed" ${order.order_status === "Completed" ? "selected" : ""}>Completed</option>
                        </select>
                        <button type="button" class="update-status-btn">Update Status</button>
                    </div>
                </div>
            `;

            card.querySelector(".update-status-btn").addEventListener("click", async function () {
                const selectedStatus = card.querySelector(".status-select").value;
                await OrderAPI.updateOrderStatus(order.reference_number, selectedStatus);
                renderDashboard();
            });

            ordersContainer.appendChild(card);
        });
    }

    // Filter tab switching
    filterLinks.forEach(link => {
        link.addEventListener("click", function (e) {
            e.preventDefault();
            filterLinks.forEach(l => l.classList.remove("active-filter"));
            link.classList.add("active-filter");
            currentFilter = link.dataset.filter;
            renderDashboard();
        });
    });

    // Demo helper: Load sample orders for presentation preview
    document.getElementById("load-sample-btn").addEventListener("click", function () {
        const existing = JSON.parse(localStorage.getItem("kanto_orders")) || [];
        const samples = [
            {
                reference_number: "KC-48291",
                customer_name: "Maria Santos",
                phone_number: "0917 555 0192",
                customer_email: "maria.santos@email.com",
                pickup_time: "ASAP",
                total_amount: 427.00,
                order_status: "Preparing",
                created_at: new Date().toLocaleString(),
                items: [
                    { name: "Beef Salpicao", price: 189, quantity: 2 },
                    { name: "House Blend Iced Tea", price: 49, quantity: 1 }
                ]
            },
            {
                reference_number: "KC-73910",
                customer_name: "Carlo Reyes",
                phone_number: "0918 442 8810",
                customer_email: "carlo.reyes@email.com",
                pickup_time: "In 30 Minutes",
                total_amount: 248.00,
                order_status: "Pending",
                created_at: new Date().toLocaleString(),
                items: [
                    { name: "Special Fried Chicken", price: 149, quantity: 1 },
                    { name: "Halo-Halo", price: 99, quantity: 1 }
                ]
            }
        ];
        localStorage.setItem("kanto_orders", JSON.stringify([...samples, ...existing]));
        renderDashboard();
    });

    // Demo helper: Clear localStorage demo orders
    document.getElementById("clear-orders-btn").addEventListener("click", function () {
        if (confirm("Clear all demo orders from browser storage?")) {
            localStorage.removeItem("kanto_orders");
            renderDashboard();
        }
    });

    renderDashboard();
});