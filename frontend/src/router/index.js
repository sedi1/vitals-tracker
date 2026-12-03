import { createRouter, createWebHistory } from 'vue-router';
import PatientsOverviewView from '../views/PatientsOverviewView.vue';
import PatientDetailView from '../views/PatientDetailView.vue';

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'patients',
      component: PatientsOverviewView
    },
    {
      path: '/patients/:id',
      name: 'patient-detail',
      component: PatientDetailView,
      props: true
    },
    {
      path: '/:pathMatch(.*)*',
      redirect: '/'
    }
  ]
});

export default router;
