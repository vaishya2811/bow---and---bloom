const filterButtons = document.querySelectorAll(".filter-btn");
const taskItems = document.querySelectorAll(".task-list li");
const searchInput = document.querySelector("#task-search");

let selectedFilter = "all";

function applyFilters() {
    const searchText = searchInput.value.toLowerCase();

    taskItems.forEach(task => {
        const taskStatus = task.dataset.status;
        const taskTitle = task.querySelector("span").textContent.toLowerCase();

        const matchesFilter =
            selectedFilter === "all" || selectedFilter === taskStatus;

        const matchesSearch = taskTitle.includes(searchText);

        if (matchesFilter && matchesSearch) {
            task.style.display = "";
        } else {
            task.style.display = "none";
        }
    });
}

filterButtons.forEach(button => {
    button.addEventListener("click", () => {
        selectedFilter = button.dataset.filter;

        filterButtons.forEach(btn => {
            btn.classList.remove("active");
        });

        button.classList.add("active");

        applyFilters();
    });
});

searchInput.addEventListener("input", applyFilters);